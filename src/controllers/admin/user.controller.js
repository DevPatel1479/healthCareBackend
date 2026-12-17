
import prisma from "../../lib/prisma.js";

import {
    successResponse,
    errorResponse,
    handleAdminError,
    validateId
} from "../../utils/adminResponse.js";

import {
    getPagination,
    paginationResponse
} from "../../utils/adminPagination.js";

import {
    safeUserSelect
} from "../../services/admin.user.service.js";
import { users_role } from "@prisma/client";

const allowedRoles = [
    "admin",
    "family_lead",
    "caregiver",
    "doctor"
];

export const listUsers = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const { role, search } = req.query;

        const where = {
            is_deleted: false,
            role: {
                not: "admin"
            }

        };

        if (role) {
            if (!allowedRoles.includes(role)) {
                return errorResponse(res, "Invalid user role.");
            }

            where.role = role;
        }

        if (search && String(search).trim()) {
            const term = String(search).trim();

            where.OR = [
                { full_name: { contains: term } },
                { email: { contains: term } },
                { phone_number: { contains: term } }
            ];
        }

        const [users, total] = await Promise.all([
            prisma.users.findMany({
                where,
                select: safeUserSelect,
                orderBy: { created_at: "desc" },
                skip,
                take: limit
            }),

            prisma.users.count({ where })
        ]);

        return res.status(200).json({
            success: true,
            message: "Users retrieved successfully.",
            data: users,
            pagination: paginationResponse(total, page, limit)
        });

    } catch (error) {
        return handleAdminError(res, error);
    }
};

export const getUserById = async (req, res) => {
    try {
        const userId = validateId(req.params.id);

        if (!userId) {
            return errorResponse(res, "Invalid user ID.");
        }

        const user = await prisma.users.findUnique({
            where: { user_id: userId },

            select: {
                ...safeUserSelect,

                family_contacts: {
                    select: {
                        id: true,
                        contact_name: true,
                        phone_number: true,
                        priority: true,
                        created_at: true
                    }
                }
            }
        });

        if (!user) {
            return errorResponse(res, "User not found.", 404);
        }

        return successResponse(
            res,
            "User retrieved successfully.",
            user
        );

    } catch (error) {
        return handleAdminError(res, error);
    }
};

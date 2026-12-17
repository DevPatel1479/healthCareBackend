
import prisma from "../../lib/prisma.js";

import {
    handleAdminError
} from "../../utils/adminResponse.js";

import {
    getPagination,
    paginationResponse
} from "../../utils/adminPagination.js";

export const listPatients = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const [patients, total] = await Promise.all([
            prisma.patients.findMany({
                include: {
                    users: {
                        select: {
                            user_id: true,
                            full_name: true,
                            email: true,
                            phone_number: true,
                            is_deleted: true
                        }
                    }
                },
                orderBy: {
                    created_at: "desc"
                },
                skip,
                take: limit
            }),

            prisma.patients.count()
        ]);

        return res.status(200).json({
            success: true,
            message: "Patients retrieved successfully.",
            data: patients,
            pagination: paginationResponse(total, page, limit)
        });

    } catch (error) {
        return handleAdminError(res, error);
    }
};

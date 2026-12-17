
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

import { writeAudit } from "../../utils/adminAudit.js";
import { safeUserSelect } from "../../services/admin.user.service.js";

export const deleteUser = async (req, res) => {
    try {
        const userId = validateId(req.params.id);

        if (!userId) {
            return errorResponse(res, "Invalid user ID.");
        }

        if (userId === req.user.user_id) {
            return errorResponse(
                res,
                "You cannot delete your own admin account."
            );
        }

        const result = await prisma.$transaction(async (tx) => {
            const user = await tx.users.findUnique({
                where: { user_id: userId }
            });

            if (!user || user.is_deleted) {
                return { notFound: true };
            }

            if (user.role === "admin") {
                const adminCount = await tx.users.count({
                    where: {
                        role: "admin",
                        is_deleted: false
                    }
                });

                if (adminCount <= 1) {
                    return { lastAdmin: true };
                }
            }

            const now = new Date();

            await tx.users.update({
                where: { user_id: userId },
                data: {
                    is_deleted: true,
                    deleted_at: now,
                    updated_at: now
                }
            });

            await writeAudit(tx, req, {
                action: "DELETE_USER",
                targetUser: user,
                oldData: {
                    is_deleted: false,
                    deleted_at: user.deleted_at
                },
                newData: {
                    is_deleted: true,
                    deleted_at: now
                }
            });

            return { deleted: true };
        });

        if (result.notFound) {
            return errorResponse(res, "Active user not found.", 404);
        }

        if (result.lastAdmin) {
            return errorResponse(
                res,
                "You cannot delete the last active administrator."
            );
        }

        return successResponse(
            res,
            "User soft-deleted successfully.",
            null
        );

    } catch (error) {
        return handleAdminError(res, error);
    }
};

export const listDeletedUsers = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const where = {
            is_deleted: true
        };

        const [users, total] = await Promise.all([
            prisma.users.findMany({
                where,
                select: safeUserSelect,
                orderBy: {
                    deleted_at: "desc"
                },
                skip,
                take: limit
            }),

            prisma.users.count({ where })
        ]);

        return res.status(200).json({
            success: true,
            message: "Deleted users retrieved successfully.",
            data: users,
            pagination: paginationResponse(total, page, limit)
        });

    } catch (error) {
        return handleAdminError(res, error);
    }
};

export const restoreUser = async (req, res) => {
    try {
        const userId = validateId(req.params.id);

        if (!userId) {
            return errorResponse(res, "Invalid user ID.");
        }

        const result = await prisma.$transaction(async (tx) => {
            const user = await tx.users.findUnique({
                where: { user_id: userId }
            });

            if (!user || !user.is_deleted) {
                return { notFound: true };
            }

            const restored = await tx.users.update({
                where: { user_id: userId },
                data: {
                    is_deleted: false,
                    deleted_at: null,
                    updated_at: new Date()
                },
                select: safeUserSelect
            });

            await writeAudit(tx, req, {
                action: "RESTORE_USER",
                targetUser: user,
                oldData: {
                    is_deleted: true,
                    deleted_at: user.deleted_at
                },
                newData: {
                    is_deleted: false,
                    deleted_at: null
                }
            });

            return { user: restored };
        });

        if (result.notFound) {
            return errorResponse(res, "Deleted user not found.", 404);
        }

        return successResponse(
            res,
            "User restored successfully.",
            result.user
        );

    } catch (error) {
        return handleAdminError(res, error);
    }
};

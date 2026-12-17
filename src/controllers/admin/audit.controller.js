
import prisma from "../../lib/prisma.js";

import {
    handleAdminError,
    errorResponse
} from "../../utils/adminResponse.js";

import {
    getPagination,
    paginationResponse
} from "../../utils/adminPagination.js";

export const getAuditLogs = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const { action, target_user_id } = req.query;

        const where = {};

        if (action) {
            where.action = String(action);
        }

        if (target_user_id !== undefined) {
            const targetId = Number(target_user_id);

            if (!Number.isInteger(targetId) || targetId <= 0) {
                return errorResponse(
                    res,
                    "Invalid target_user_id."
                );
            }

            where.target_user_id = targetId;
        }

        const [logs, total] = await Promise.all([
            prisma.admin_audit_logs.findMany({
                where,
                orderBy: {
                    created_at: "desc"
                },
                skip,
                take: limit
            }),

            prisma.admin_audit_logs.count({ where })
        ]);

        return res.status(200).json({
            success: true,
            message: "Audit logs retrieved successfully.",
            data: logs,
            pagination: paginationResponse(total, page, limit)
        });

    } catch (error) {
        return handleAdminError(res, error);
    }
};

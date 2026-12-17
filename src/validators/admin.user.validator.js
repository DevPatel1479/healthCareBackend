
import { z } from "zod";

export const userIdSchema = z.object({
    id: z.coerce.number().int().positive(),
});

export const listUsersSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    role: z.enum([
        "admin",
        "family_lead",
        "caregiver",
        "doctor",
    ]).optional(),
});

export const updateUserSchema = z.object({
    full_name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().max(255).nullable().optional(),
    phone_number: z.string().trim().min(7).max(20).optional(),
    is_verified: z.boolean().optional(),

    // Caregiver-specific fields
    specialization: z.string().trim().max(100).nullable().optional(),
    experience_years: z.number().int().min(0).max(60).nullable().optional(),
    assigned_area: z.string().trim().max(100).nullable().optional(),
    is_active: z.boolean().nullable().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    {
        message: "At least one field must be provided for update",
    }
);

export const auditLogsSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    action: z.enum(["UPDATE", "DELETE", "RESTORE"]).optional(),
    admin_user_id: z.coerce.number().int().positive().optional(),
    target_user_id: z.coerce.number().int().positive().optional(),
});

export const deletedUsersSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    role: z.enum([
        "admin",
        "family_lead",
        "caregiver",
        "doctor",
    ]).optional(),
});

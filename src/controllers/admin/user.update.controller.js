
import prisma from "../../lib/prisma.js";

import {
    successResponse,
    errorResponse,
    handleAdminError,
    validateId
} from "../../utils/adminResponse.js";

import { writeAudit } from "../../utils/adminAudit.js";

import {
    safeUserSelect,
    buildUserUpdateData,
    buildCaregiverUpdateData
} from "../../services/admin.user.service.js";

const userFields = [
    "full_name",
    "email",
    "phone_number",
    "is_verified"
];

const caregiverFields = [
    "specialization",
    "experience_years",
    "assigned_area",
    "is_active",
    "joining_date"
];

const validateUpdateBody = (body) => {
    const fields = Object.keys(body);

    if (!fields.length) {
        return "Provide at least one field to update.";
    }

    const invalidFields = fields.filter(
        field =>
            !userFields.includes(field) &&
            !caregiverFields.includes(field)
    );

    if (invalidFields.length) {
        return `Invalid fields: ${invalidFields.join(", ")}`;
    }

    if (
        body.full_name !== undefined &&
        (
            typeof body.full_name !== "string" ||
            body.full_name.trim().length < 1 ||
            body.full_name.trim().length > 100
        )
    ) {
        return "Full name must be between 1 and 100 characters.";
    }

    if (
        body.email !== undefined &&
        body.email !== null &&
        (
            typeof body.email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)
        )
    ) {
        return "Enter a valid email address.";
    }

    if (
        body.phone_number !== undefined &&
        (
            typeof body.phone_number !== "string" ||
            body.phone_number.trim().length < 1 ||
            body.phone_number.trim().length > 20
        )
    ) {
        return "Phone number must be between 1 and 20 characters.";
    }

    if (
        body.is_verified !== undefined &&
        typeof body.is_verified !== "boolean"
    ) {
        return "is_verified must be a boolean.";
    }

    if (
        body.experience_years !== undefined &&
        (
            !Number.isInteger(body.experience_years) ||
            body.experience_years < 0
        )
    ) {
        return "experience_years must be a non-negative integer.";
    }

    if (
        body.is_active !== undefined &&
        typeof body.is_active !== "boolean"
    ) {
        return "is_active must be a boolean.";
    }

    if (
        body.specialization !== undefined &&
        body.specialization !== null &&
        (
            typeof body.specialization !== "string" ||
            body.specialization.length > 100
        )
    ) {
        return "Specialization must not exceed 100 characters.";
    }

    if (
        body.assigned_area !== undefined &&
        body.assigned_area !== null &&
        (
            typeof body.assigned_area !== "string" ||
            body.assigned_area.length > 100
        )
    ) {
        return "Assigned area must not exceed 100 characters.";
    }

    return null;
};

export const updateUser = async (req, res) => {
    try {
        const userId = validateId(req.params.id);

        if (!userId) {
            return errorResponse(res, "Invalid user ID.");
        }

        const validationError = validateUpdateBody(req.body);

        if (validationError) {
            return errorResponse(res, validationError);
        }

        const caregiverFieldsProvided = caregiverFields.some(
            field => req.body[field] !== undefined
        );

        const result = await prisma.$transaction(async (tx) => {
            const existingUser = await tx.users.findUnique({
                where: { user_id: userId },
                include: {
                    caregiver_master: true
                }
            });

            if (!existingUser || existingUser.is_deleted) {
                return { notFound: true };
            }

            if (
                caregiverFieldsProvided &&
                existingUser.role !== "caregiver"
            ) {
                return { invalidCaregiverUpdate: true };
            }

            const oldData = {
                full_name: existingUser.full_name,
                email: existingUser.email,
                phone_number: existingUser.phone_number,
                is_verified: existingUser.is_verified,
                caregiver_master: existingUser.caregiver_master
            };

            const userData = buildUserUpdateData(req.body);

            if (Object.keys(userData).length) {
                await tx.users.update({
                    where: { user_id: userId },
                    data: userData
                });
            }

            if (caregiverFieldsProvided) {
                const caregiverData =
                    buildCaregiverUpdateData(req.body);

                await tx.caregiver_master.upsert({
                    where: {
                        caregiver_id: userId
                    },

                    create: {
                        caregiver_id: userId,
                        ...caregiverData
                    },

                    update: caregiverData
                });
            }

            const updatedUser = await tx.users.findUnique({
                where: { user_id: userId },
                select: safeUserSelect
            });

            await writeAudit(tx, req, {
                action: "UPDATE_USER",
                targetUser: existingUser,
                oldData,
                newData: updatedUser
            });

            return { user: updatedUser };
        });

        if (result.notFound) {
            return errorResponse(res, "Active user not found.", 404);
        }

        if (result.invalidCaregiverUpdate) {
            return errorResponse(
                res,
                "Caregiver fields can only be updated for caregiver users."
            );
        }

        return successResponse(
            res,
            "User updated successfully.",
            result.user
        );

    } catch (error) {
        if (error.message === "Invalid joining_date.") {
            return errorResponse(res, error.message);
        }

        return handleAdminError(res, error);
    }
};

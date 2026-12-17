
export const safeUserSelect = {
    user_id: true,
    role: true,
    full_name: true,
    email: true,
    phone_number: true,
    is_verified: true,
    last_login: true,
    created_at: true,
    updated_at: true,
    is_deleted: true,
    deleted_at: true,

    caregiver_master: {
        select: {
            caregiver_id: true,
            specialization: true,
            experience_years: true,
            assigned_area: true,
            is_active: true,
            joining_date: true
        }
    }
};

export const buildUserUpdateData = (body) => {
    const data = {};

    if (body.full_name !== undefined) {
        data.full_name = body.full_name.trim();
    }

    if (body.email !== undefined) {
        data.email = body.email?.trim().toLowerCase() || null;
    }

    if (body.phone_number !== undefined) {
        data.phone_number = body.phone_number.trim();
    }

    if (body.is_verified !== undefined) {
        data.is_verified = body.is_verified;
    }

    if (Object.keys(data).length > 0) {
        data.updated_at = new Date();
    }

    return data;
};

export const buildCaregiverUpdateData = (body) => {
    const data = {};

    if (body.specialization !== undefined) {
        data.specialization = body.specialization;
    }

    if (body.experience_years !== undefined) {
        data.experience_years = body.experience_years;
    }

    if (body.assigned_area !== undefined) {
        data.assigned_area = body.assigned_area;
    }

    if (body.is_active !== undefined) {
        data.is_active = body.is_active;
    }

    if (body.joining_date !== undefined) {
        const parsedDate = body.joining_date === null
            ? null
            : new Date(body.joining_date);

        if (
            parsedDate !== null &&
            Number.isNaN(parsedDate.getTime())
        ) {
            throw new Error("Invalid joining_date.");
        }

        data.joining_date = parsedDate;
    }

    if (Object.keys(data).length > 0) {
        data.updated_at = new Date();
    }

    return data;
};

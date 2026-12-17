
export const successResponse = (res, message, data, status = 200) => {
    return res.status(status).json({
        success: true,
        message,
        data
    });
};

export const errorResponse = (res, message, status = 400) => {
    return res.status(status).json({
        success: false,
        message
    });
};

export const handleAdminError = (res, error) => {
    console.error("Admin API error:", error);

    if (error.code === "P2002") {
        return errorResponse(
            res,
            "A user with this email already exists.",
            409
        );
    }

    if (error.code === "P2025") {
        return errorResponse(res, "Record not found.", 404);
    }

    return errorResponse(res, "Something went wrong.", 500);
};

export const validateId = (id) => {
    const parsedId = Number(id);

    return Number.isInteger(parsedId) && parsedId > 0
        ? parsedId
        : null;
};

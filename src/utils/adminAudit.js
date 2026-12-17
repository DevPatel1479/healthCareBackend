
const toJsonSafe = (value) => {
    if (value === null || value === undefined) return null;

    return JSON.parse(JSON.stringify(value));
};

const resolveAdminName = async (tx, user) => {
    const tokenName = typeof user?.full_name === "string"
        ? user.full_name.trim()
        : "";

    if (tokenName) {
        return tokenName.slice(0, 100);
    }

    if (user?.user_id) {
        const adminUser = await tx.users.findUnique({
            where: { user_id: user.user_id },
            select: { full_name: true }
        });

        const dbName = adminUser?.full_name?.trim();
        if (dbName) {
            return dbName.slice(0, 100);
        }
    }

    return `Admin #${user?.user_id ?? "unknown"}`.slice(0, 100);
};

export const writeAudit = async (tx, req, {
    action,
    targetUser = null,
    oldData = null,
    newData = null
}) => {
    const adminName = await resolveAdminName(tx, req.user);

    return tx.admin_audit_logs.create({
        data: {
            admin_user_id: req.user.user_id,
            admin_name: adminName,
            action,

            target_user_id: targetUser?.user_id ?? null,
            target_user_role: targetUser?.role ?? null,
            target_user_name: targetUser?.full_name ?? null,

            old_data: oldData === null
                ? undefined
                : toJsonSafe(oldData),

            new_data: newData === null
                ? undefined
                : toJsonSafe(newData),

            ip_address: req.ip,
            user_agent: req.get("user-agent") || null
        }
    });
};

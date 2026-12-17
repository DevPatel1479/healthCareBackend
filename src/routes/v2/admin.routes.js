
import express from "express";

import {
    listUsers,
    getUserById
} from "../../controllers/admin/user.controller.js";

import {
    updateUser
} from "../../controllers/admin/user.update.controller.js";

import {
    deleteUser,
    listDeletedUsers,
    restoreUser
} from "../../controllers/admin/user.delete.controller.js";

import {
    listPatients
} from "../../controllers/admin/patient.controller.js";

import {
    getAuditLogs
} from "../../controllers/admin/audit.controller.js";

import {
    authMiddleware,
    authorizeAdmin
} from "../../middlewares/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeAdmin);

// Static routes first
router.get("/patients", listPatients);
router.get("/deleted-users", listDeletedUsers);
router.get("/audit-logs", getAuditLogs);

// General user routes
router.get("/", listUsers);
router.get("/:id", getUserById);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);
router.post("/:id/restore", restoreUser);

export default router;

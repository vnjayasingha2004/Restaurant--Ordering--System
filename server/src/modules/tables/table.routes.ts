import { Router } from "express";
import {
    finishCleaning,
    getAll,
    create,
    update,
    changeMaintenance,
    remove
} from "./table.controller";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import {
    createTableSchema,
    updateTableSchema,
    tableMaintenanceSchema
} from "./table.validation";

const router = Router();

router.get(
    "/",
    requireRole("staff", "admin"),
    getAll
);

router.post(
    "/",
    requireRole("admin"),
    validate(createTableSchema),
    create
);

router.patch(
    "/:id",
    requireRole("admin"),
    validate(updateTableSchema),
    update
);

router.patch(
    "/:id/maintenance",
    requireRole("staff", "admin"),
    validate(tableMaintenanceSchema),
    changeMaintenance
);

router.patch(
    "/:id/finish-cleaning",
    requireRole("staff", "admin"),
    finishCleaning
);

router.delete(
    "/:id",
    requireRole("admin"),
    remove
);

export default router;

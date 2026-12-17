import { Router } from "express";

import {
    getAll,
    getOne,
    getAllForStaff,
    create,
    update,
    changeAvailability,
    remove
} from "./menu.controller";

import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import {
    createMenuItemSchema,
    updateMenuItemSchema,
    menuItemAvailabilitySchema
} from "./menu.validation";

const router = Router();

router.get("/", getAll);

router.get(
    "/items",
    requireRole("staff", "admin"),
    getAllForStaff
);

router.get("/items/:itemId", getOne);

router.post(
    "/items",
    requireRole("admin"),
    validate(createMenuItemSchema),
    create
);

router.patch(
    "/items/:itemId",
    requireRole("admin"),
    validate(updateMenuItemSchema),
    update
);

router.patch(
    "/items/:itemId/availability",
    requireRole("staff", "admin"),
    validate(menuItemAvailabilitySchema),
    changeAvailability
);

router.delete(
    "/items/:itemId",
    requireRole("admin"),
    remove
);

export default router;

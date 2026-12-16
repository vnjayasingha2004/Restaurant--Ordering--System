import { Router } from "express";

import {
    getAll,
    getAllForStaff,
    create,
    update,
    remove
} from "./category.controller";

import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import {
    createCategorySchema,
    updateCategorySchema
} from "./category.validation";

const router = Router();

router.get("/", getAll);

router.get(
    "/all",
    requireRole("staff", "admin"),
    getAllForStaff
);

router.post(
    "/",
    requireRole("admin"),
    validate(createCategorySchema),
    create
);

router.patch(
    "/:id",
    requireRole("admin"),
    validate(updateCategorySchema),
    update
);

router.delete(
    "/:id",
    requireRole("admin"),
    remove
);

export default router;

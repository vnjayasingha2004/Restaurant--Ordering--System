import { Router } from "express";

import {
    getAvailability,
    create,
    getMine,
    getAll,
    getById,
    cancel,
    checkIn,
    complete
} from "./reservation.controller";

import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { createReservationSchema } from "./reservation.validation";

const router = Router();

router.get("/availability", getAvailability);

router.get(
    "/my",
    requireRole("customer"),
    getMine
);

router.get(
    "/",
    requireRole("staff", "admin"),
    getAll
);

router.post(
    "/",
    requireRole("customer"),
    validate(createReservationSchema),
    create
);

router.get(
    "/:id",
    requireRole("customer", "staff", "admin"),
    getById
);

router.patch(
    "/:id/cancel",
    requireRole("customer"),
    cancel
);

router.patch(
    "/:id/check-in",
    requireRole("staff", "admin"),
    checkIn
);

router.patch(
    "/:id/complete",
    requireRole("staff", "admin"),
    complete
);

export default router;
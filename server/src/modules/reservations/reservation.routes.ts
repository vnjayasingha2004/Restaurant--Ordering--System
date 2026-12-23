import { Router } from "express";

import {
    getAvailability,
    create,
    createByPhone,
    moveTable,
    getMine,
    getAll,
    getById,
    cancel,
    checkIn,
    complete,
    noShow
} from "./reservation.controller";

import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { rateLimit } from "../../middleware/rateLimit";
import {
    createReservationSchema,
    moveTableSchema,
    phoneReservationSchema
} from "./reservation.validation";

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
    rateLimit(30, 15, "Too many bookings from this connection. Please try again later."),
    validate(createReservationSchema),
    create
);

router.post(
    "/phone",
    requireRole("staff", "admin"),
    validate(phoneReservationSchema),
    createByPhone
);

router.patch(
    "/:id/table",
    requireRole("staff", "admin"),
    validate(moveTableSchema),
    moveTable
);

router.get(
    "/:id",
    requireRole("customer", "staff", "admin"),
    getById
);

router.patch(
    "/:id/cancel",
    requireRole("customer", "staff", "admin"),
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

router.patch(
    "/:id/no-show",
    requireRole("staff", "admin"),
    noShow
);

export default router;
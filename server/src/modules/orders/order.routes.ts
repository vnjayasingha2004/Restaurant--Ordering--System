import { Router } from "express";

import { create, getCharges } from "./order.controller";
import { cancelTracked, trackOrder } from "./orderTracking.controller";
import { updateStatus } from "./orderStatus.controller";
import { getAll, getOne, getMyOrders, getSales, setRefunded } from "./orderManagement.controller";
import { getMine, pickUp, deliver, handBack } from "./orderDelivery.controller";

import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";
import { rateLimit } from "../../middleware/rateLimit";
import { createOrderSchema } from "./order.validation";
import { updateOrderStatusSchema } from "./orderStatus.validation";

const router = Router();

router.post(
    "/",
    rateLimit(10, 15),
    validate(createOrderSchema),
    create
);

router.get(
    "/track",
    trackOrder
);

router.patch(
    "/track/cancel",
    cancelTracked
);

router.get(
    "/charges",
    getCharges
);

router.get(
    "/mine",
    requireRole("customer"),
    getMyOrders
);

router.get(
    "/deliveries",
    requireRole("courier"),
    getMine
);

router.patch(
    "/:id/pick-up",
    requireRole("courier"),
    pickUp
);

router.patch(
    "/:id/deliver",
    requireRole("courier"),
    deliver
);

router.patch(
    "/:id/hand-back",
    requireRole("courier"),
    handBack
);

router.get(
    "/",
    requireRole("staff", "admin"),
    getAll
);

router.get(
    "/sales",
    requireRole("admin"),
    getSales
);

router.get(
    "/:id",
    requireRole("staff", "admin"),
    getOne
);

router.patch(
    "/:id/status",
    requireRole("staff", "admin"),
    validate(updateOrderStatusSchema),
    updateStatus
);

router.patch(
    "/:id/refunded",
    requireRole("admin"),
    setRefunded
);

export default router;

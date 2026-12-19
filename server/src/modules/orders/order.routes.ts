import { Router } from "express";

import { create } from "./order.controller";
import { trackOrder } from "./orderTracking.controller";
import { updateStatus } from "./orderStatus.controller";
import { getAll, getOne, getMyOrders } from "./orderManagement.controller";
import { getMine, pickUp, deliver } from "./orderDelivery.controller";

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

router.get(
    "/",
    requireRole("staff", "admin"),
    getAll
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

export default router;

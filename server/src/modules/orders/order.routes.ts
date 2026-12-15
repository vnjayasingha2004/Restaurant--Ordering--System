
import { Router } from "express";

import { create } from "./order.controller";
import { trackOrder } from "./orderTracking.controller";

import { validate } from "../../middleware/validate";
import { createOrderSchema } from "./order.validation";

const router = Router();

// Guest checkout
router.post(
    "/",
    validate(createOrderSchema),
    create
);

// Secure order tracking
router.get(
    "/track",
    trackOrder
);

export default router;

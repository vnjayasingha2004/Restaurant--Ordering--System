import { Router, urlencoded } from "express";

import { payHereNotify, start } from "./payment.controller";
import { payHereNoticeSchema } from "./payment.validation";

import { rateLimit } from "../../middleware/rateLimit";
import { validate } from "../../middleware/validate";

const router = Router();

router.post(
    "/start",
    rateLimit(20, 15),
    start
);

router.post(
    "/payhere/notify",
    urlencoded({ extended: false, limit: "10kb" }),
    validate(payHereNoticeSchema),
    payHereNotify
);

export default router;

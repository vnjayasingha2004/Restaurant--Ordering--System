import { recordPayHereNotice, startPayment } from "./payment.service";
import type { PayHereNotice } from "./payhere";

import { ApiError } from "../../utils/ApiError";
import { asyncHandler } from "../../utils/asyncHandler";

export const start = asyncHandler(async (req, res) => {
    const trackingToken = req.header("x-order-tracking-token");

    if (!trackingToken) {
        throw new ApiError(400, "Order tracking token is required");
    }

    const checkout = await startPayment(trackingToken);

    res.status(200).json({
        success: true,
        message: "Payment started",
        data: checkout
    });
});

export const payHereNotify = asyncHandler(async (req, res) => {
    await recordPayHereNotice(req.body as PayHereNotice);

    res.status(200).json({
        success: true,
        message: "Payment message received"
    });
});

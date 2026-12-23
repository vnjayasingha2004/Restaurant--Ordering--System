import { Request } from "express";

import { cancelTrackedOrder, getOrderTracking } from "./orderTracking.service";
import { ApiError } from "../../utils/ApiError";
import { asyncHandler } from "../../utils/asyncHandler";

function getToken(req: Request): string {
    const trackingToken = req.header("x-order-tracking-token");

    if (!trackingToken) {
        throw new ApiError(400, "Order tracking token is required");
    }

    return trackingToken;
}

export const trackOrder = asyncHandler(async (req, res) => {
    const order = await getOrderTracking(getToken(req));

    res.status(200).json({
        success: true,
        message: "Order tracking retrieved successfully",
        data: order
    });
});

export const cancelTracked = asyncHandler(async (req, res) => {
    const order = await cancelTrackedOrder(getToken(req));

    res.status(200).json({
        success: true,
        message: "Order cancelled",
        data: order
    });
});

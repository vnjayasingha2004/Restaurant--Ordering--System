
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { getOrderTracking } from "./orderTracking.service";
import { ApiError } from "../../utils/ApiError";

function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => Promise<unknown>
): RequestHandler {
    return (req, res, next) => {
        void handler(req, res, next).catch(next);
    };
}

export const trackOrder = asyncHandler(async (req, res) => {
    const trackingToken = req.header(
        "x-order-tracking-token"
    );

    if (!trackingToken) {
        throw new ApiError(
            400,
            "Order tracking token is required"
        );
    }

    const order = await getOrderTracking(trackingToken);

    res.status(200).json({
        success: true,
        message: "Order tracking retrieved successfully",
        data: order
    });
});

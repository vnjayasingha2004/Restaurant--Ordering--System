
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { updateOrderStatus } from "./orderStatus.service";
import type { UpdateOrderStatusBody } from "./orderStatus.validation";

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

export const updateStatus = asyncHandler(async (req, res) => {
    // Only authenticated staff and administrators can update orders.
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    if (
        req.user.role !== "staff" &&
        req.user.role !== "admin"
    ) {
        throw new ApiError(403, "Permission denied");
    }

    const orderId = req.params.id;

    if (typeof orderId !== "string" || !orderId) {
        throw new ApiError(400, "Invalid order ID");
    }

    const input = req.body as UpdateOrderStatusBody;

    const order = await updateOrderStatus({
        orderId,
        status: input.status,
        note: input.note,
        changedBy: req.user.id
    });

    res.status(200).json({
        success: true,
        message: "Order status updated successfully",
        data: order
    });
});

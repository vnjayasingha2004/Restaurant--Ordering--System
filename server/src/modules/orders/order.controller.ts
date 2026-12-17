
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { createOrder } from "./order.service";
import type { CreateOrderBody } from "./order.validation";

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

export const create = asyncHandler(async (req, res) => {
    const guestId = req.header("x-guest-id");
    const idempotencyKey = req.header("idempotency-key");

    if (!guestId) {
        throw new ApiError(400, "Guest ID is required");
    }

    if (!idempotencyKey) {
        throw new ApiError(
            400,
            "Checkout idempotency key is required"
        );
    }

    const input = req.body as CreateOrderBody;

    const customerId =
        req.user?.role === "customer" ? req.user.id : null;

    const result = await createOrder(
        guestId,
        input,
        idempotencyKey,
        customerId
    );

    const { order, trackingToken } = result;

    // Only return safe order information.
    // Never expose the tracking token hash.
    const safeOrder = {
        id: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        items: order.items,
        orderType: order.orderType,
        deliveryAddress: order.deliveryAddress,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        notes: order.notes,
        createdAt: order.createdAt
    };

    res.status(201).json({
        success: true,
        message: "Order placed successfully",
        data: {
            order: safeOrder,
            trackingToken
        }
    });
});

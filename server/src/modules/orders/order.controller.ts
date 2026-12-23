import { createOrder, getDeliveryFee } from "./order.service";
import type { CreateOrderBody } from "./order.validation";
import { isOnlinePaymentReady } from "../payments/payhere";

import { ApiError } from "../../utils/ApiError";
import { asyncHandler } from "../../utils/asyncHandler";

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

export const getCharges = asyncHandler(async (_req, res) => {
    res.status(200).json({
        success: true,
        data: {
            deliveryFee: getDeliveryFee(),
            onlinePayment: isOnlinePaymentReady()
        }
    });
});

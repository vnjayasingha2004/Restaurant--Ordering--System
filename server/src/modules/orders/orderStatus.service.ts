import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import {
    Order,
    type OrderStatus,
    type OrderType,
    type PaymentMethod
} from "./order.model";
import { notifyOrderStatusUpdated } from "../../sockets/socket";

const STATUS_TRANSITIONS: Record<
    OrderType,
    Partial<Record<OrderStatus, OrderStatus[]>>
> = {
    delivery: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: ["ready_for_pickup", "cancelled"],
        ready_for_pickup: ["cancelled"],
        out_for_delivery: ["delivered", "ready_for_pickup", "cancelled"]
    },

    takeaway: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: [
            "ready_for_pickup",
            "ready_for_collection",
            "cancelled"
        ],
        ready_for_pickup: ["collected", "cancelled"],
        ready_for_collection: ["collected", "cancelled"]
    },

    dine_in: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: ["ready", "cancelled"],
        ready: ["served", "cancelled"]
    }
};

const FINISHED: OrderStatus[] = ["delivered", "collected", "served"];
const STOPPED: OrderStatus[] = ["rejected", "cancelled"];

type UpdateOrderStatusInput = {
    orderId: string;
    status: OrderStatus;
    note?: string;
    changedBy?: string;
};

export async function updateOrderStatus(
    input: UpdateOrderStatusInput
) {
    const {
        orderId,
        status,
        note = "",
        changedBy
    } = input;

    if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError(400, "Invalid order ID");
    }

    if (
        typeof note !== "string" ||
        note.length > 500
    ) {
        throw new ApiError(400, "Invalid status note");
    }

    let changedById: mongoose.Types.ObjectId | null = null;

    if (changedBy) {
        if (!mongoose.isValidObjectId(changedBy)) {
            throw new ApiError(400, "Invalid staff ID");
        }

        changedById = new mongoose.Types.ObjectId(changedBy);
    }

    if (STOPPED.includes(status) && !note.trim()) {
        throw new ApiError(400, "Give the customer a reason");
    }

    const order = await Order.findById(orderId)
        .select("status orderType paymentMethod")
        .lean() as {
            status: OrderStatus;
            orderType: OrderType;
            paymentMethod: PaymentMethod;
        } | null;

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    const allowedTransitions =
        STATUS_TRANSITIONS[order.orderType][order.status] ?? [];

    if (!allowedTransitions.includes(status)) {
        throw new ApiError(
            409,
            `Order cannot move from ${order.status} to ${status}`
        );
    }

    const now = new Date();

    const updatedOrder = await Order.findOneAndUpdate(
        {
            _id: orderId,
            status: order.status
        },
        {
            $set: {
                status,

                ...(FINISHED.includes(status)
                    ? {
                        completedAt: now,
                        riderLocation: null,
                        ...(order.paymentMethod === "online"
                            ? {}
                            : { paymentStatus: "paid", paidAt: now })
                    }
                    : {}),

                ...(STOPPED.includes(status)
                    ? {
                        rejectionReason: note.trim(),
                        riderLocation: null
                    }
                    : {}),

                ...(status === "ready_for_pickup"
                    ? {
                        courierId: null,
                        riderLocation: null
                    }
                    : {})
            },

            $push: {
                statusHistory: {
                    status,
                    note: note.trim(),
                    changedBy: changedById,
                    changedAt: now
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    ).select("-idempotencyKey -guestId -trackingTokenHash");

    if (!updatedOrder) {
        throw new ApiError(
            409,
            "Order status changed. Please refresh and try again."
        );
    }

    notifyOrderStatusUpdated({
        orderId: String(updatedOrder._id),
        orderNumber: updatedOrder.orderNumber,
        orderType: updatedOrder.orderType,
        status: updatedOrder.status,
        changedAt: new Date().toISOString()
    });

    return updatedOrder;
}


import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import {
    Order,
    type OrderStatus,
    type OrderType
} from "./order.model";
import { notifyOrderStatusUpdated } from "../../sockets/socket";

const STATUS_TRANSITIONS: Record<
    OrderType,
    Partial<Record<OrderStatus, OrderStatus[]>>
> = {
    delivery: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: ["out_for_delivery"],
        out_for_delivery: ["delivered"]
    },

    takeaway: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: [
            "ready_for_pickup",
            "ready_for_collection"
        ],
        ready_for_pickup: ["collected"],
        ready_for_collection: ["collected"]
    },

    dine_in: {
        pending: ["accepted", "rejected", "cancelled"],
        accepted: ["preparing", "cancelled"],
        preparing: ["ready"],
        ready: ["served"]
    }
};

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

    const order = await Order.findById(orderId)
        .select("status orderType")
        .lean() as {
            status: OrderStatus;
            orderType: OrderType;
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

    // Only update if the order still has its original status.
    // This prevents simultaneous requests from overwriting each other.
    const updatedOrder = await Order.findOneAndUpdate(
        {
            _id: orderId,
            status: order.status
        },
        {
          $set: {
    status,

    ...(
        ["delivered", "collected", "served"].includes(status)
            ? { completedAt: new Date() }
            : {}
    ),

    ...(status === "rejected"
        ? { rejectionReason: note.trim() }
        : {})
},

            $push: {
                statusHistory: {
                    status,
                    note: note.trim(),
                    changedBy: changedById,
                    changedAt: new Date()
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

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

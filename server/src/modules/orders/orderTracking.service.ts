
import { createHash } from "node:crypto";

import { ApiError } from "../../utils/ApiError";
import { notifyOrderStatusUpdated } from "../../sockets/socket";
import { Order } from "./order.model";

type TrackingOrder = {
    orderNumber: string;
    status: string;
    orderType: string;
    items: {
        name: string;
        quantity: number;
        lineTotal: number;
        selectedOptions?: { optionName: string }[];
    }[];
    subtotal: number;
    deliveryFee: number;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    notes?: string;
    riderLocation?: {
        lat: number;
        lng: number;
        updatedAt: Date;
    } | null;
    statusHistory: {
        status: string;
        changedAt: Date;
    }[];
    rejectionReason?: string;
    createdAt: Date;
    updatedAt: Date;
};

export function hashToken(trackingToken: string) {
    const token = trackingToken?.trim();

    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
        throw new ApiError(400, "Invalid tracking token");
    }

    return createHash("sha256")
        .update(token)
        .digest("hex");
}

export async function getOrderTracking(
    trackingToken: string
) {
    const trackingTokenHash = hashToken(trackingToken);

    const order = await Order.findOne({
        trackingTokenHash
    })
        .select([
            "orderNumber",
            "status",
            "orderType",
            "items.name",
            "items.quantity",
            "items.lineTotal",
            "items.selectedOptions.optionName",
            "subtotal",
            "deliveryFee",
            "totalAmount",
            "paymentMethod",
            "paymentStatus",
            "notes",
            "riderLocation",
            "statusHistory.status",
            "statusHistory.changedAt",
            "rejectionReason",
            "createdAt",
            "updatedAt"
        ].join(" "))
        .lean() as TrackingOrder | null;

    if (!order) {
        throw new ApiError(
            404,
            "Order not found or tracking token is invalid"
        );
    }

    return {
        orderNumber: order.orderNumber,
        status: order.status,
        orderType: order.orderType,

        items: order.items.map(item => ({
            name: item.name,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
            options: (item.selectedOptions ?? []).map(option => option.optionName)
        })),

        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,

        notes: order.notes ?? "",

        riderLocation:
            order.status === "out_for_delivery" && order.riderLocation
                ? order.riderLocation
                : null,

        statusHistory: order.statusHistory.map(history => ({
            status: history.status,
            changedAt: history.changedAt
        })),

        rejectionReason:
            ["rejected", "cancelled"].includes(order.status) && order.rejectionReason
                ? order.rejectionReason
                : null,

        createdAt: order.createdAt,
        updatedAt: order.updatedAt
    };
}

export async function cancelTrackedOrder(trackingToken: string) {
    const trackingTokenHash = hashToken(trackingToken);
    const now = new Date();

    const order = await Order.findOneAndUpdate(
        {
            trackingTokenHash,
            status: { $in: ["awaiting_payment", "pending"] }
        },
        {
            $set: {
                status: "cancelled",
                rejectionReason: "You cancelled this order."
            },
            $push: {
                statusHistory: {
                    status: "cancelled",
                    note: "Cancelled by the customer",
                    changedAt: now
                }
            }
        },
        { returnDocument: "after" }
    ).select("orderNumber orderType status");

    if (!order) {
        throw new ApiError(
            409,
            "The kitchen has already started on this order. Please call us."
        );
    }

    notifyOrderStatusUpdated({
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        status: order.status,
        changedAt: now.toISOString()
    });

    return getOrderTracking(trackingToken);
}

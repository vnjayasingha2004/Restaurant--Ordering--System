
import { createHash } from "node:crypto";

import { ApiError } from "../../utils/ApiError";
import { Order } from "./order.model";

type TrackingOrder = {
    orderNumber: string;
    status: string;
    orderType: string;
    items: {
        name: string;
        quantity: number;
    }[];
    totalAmount: number;
    riderLocation?: {
        lat: number;
        lng: number;
        updatedAt: Date;
    } | null;
    statusHistory: {
        status: string;
        changedAt: Date;
    }[];
    createdAt: Date;
    updatedAt: Date;
};

export async function getOrderTracking(
    trackingToken: string
) {
    const token = trackingToken?.trim();

    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
        throw new ApiError(400, "Invalid tracking token");
    }

    const trackingTokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    const order = await Order.findOne({
        trackingTokenHash
    })
        .select([
            "orderNumber",
            "status",
            "orderType",
            "items.name",
            "items.quantity",
            "totalAmount",
            "riderLocation",
            "statusHistory.status",
            "statusHistory.changedAt",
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
            quantity: item.quantity
        })),

        totalAmount: order.totalAmount,

        riderLocation:
            order.status === "out_for_delivery" && order.riderLocation
                ? order.riderLocation
                : null,

        statusHistory: order.statusHistory.map(history => ({
            status: history.status,
            changedAt: history.changedAt
        })),

        createdAt: order.createdAt,
        updatedAt: order.updatedAt
    };
}

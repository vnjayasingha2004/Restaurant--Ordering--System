import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { Order } from "./order.model";
import { notifyOrderStatusUpdated } from "../../sockets/socket";

const WAITING_FIELDS = [
    "orderNumber",
    "items.name",
    "items.quantity",
    "deliveryAddress.city",
    "deliveryAddress.location",
    "totalAmount",
    "paymentMethod",
    "status",
    "createdAt"
].join(" ");

const RIDER_FIELDS = [
    "orderNumber",
    "customerName",
    "customerPhone",
    "items.name",
    "items.quantity",
    "deliveryAddress",
    "totalAmount",
    "paymentMethod",
    "paymentStatus",
    "status",
    "courierId",
    "notes",
    "createdAt"
].join(" ");

function checkIds(orderId: string, courierId: string) {
    if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError(400, "Invalid order ID");
    }

    if (!mongoose.isValidObjectId(courierId)) {
        throw new ApiError(400, "Invalid rider ID");
    }
}

function sendUpdate(order: {
    _id: unknown;
    orderNumber: string;
    status: string;
}) {
    notifyOrderStatusUpdated({
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        orderType: "delivery",
        status: order.status,
        changedAt: new Date().toISOString()
    });
}

export async function getDeliveries(courierId: string) {
    if (!mongoose.isValidObjectId(courierId)) {
        throw new ApiError(400, "Invalid rider ID");
    }

    const [waiting, mine] = await Promise.all([
        Order.find({
            orderType: "delivery",
            status: "ready_for_pickup",
            courierId: null
        })
            .select(WAITING_FIELDS)
            .sort({ createdAt: 1 })
            .lean(),

        Order.find({
            orderType: "delivery",
            status: "out_for_delivery",
            courierId
        })
            .select(RIDER_FIELDS)
            .sort({ createdAt: 1 })
            .lean()
    ]);

    return { waiting, mine };
}

export async function pickUpOrder(orderId: string, courierId: string) {
    checkIds(orderId, courierId);

    const now = new Date();

    const order = await Order.findOneAndUpdate(
        {
            _id: orderId,
            orderType: "delivery",
            status: "ready_for_pickup",
            courierId: null
        },
        {
            $set: {
                status: "out_for_delivery",
                courierId
            },
            $push: {
                statusHistory: {
                    status: "out_for_delivery",
                    note: "Picked up by rider",
                    changedBy: courierId,
                    changedAt: now
                }
            }
        },
        { returnDocument: "after" }
    ).select(RIDER_FIELDS);

    if (!order) {
        throw new ApiError(
            409,
            "This order is not ready or another rider has it"
        );
    }

    sendUpdate(order);

    return order;
}

export async function markDelivered(orderId: string, courierId: string) {
    checkIds(orderId, courierId);

    const now = new Date();
    const paidOnline = await Order.exists({ _id: orderId, paymentMethod: "online" });

    const order = await Order.findOneAndUpdate(
        {
            _id: orderId,
            orderType: "delivery",
            status: "out_for_delivery",
            courierId
        },
        {
            $set: {
                status: "delivered",
                completedAt: now,
                riderLocation: null,
                ...(paidOnline ? {} : { paymentStatus: "paid", paidAt: now })
            },
            $push: {
                statusHistory: {
                    status: "delivered",
                    note: "Delivered by rider",
                    changedBy: courierId,
                    changedAt: now
                }
            }
        },
        { returnDocument: "after" }
    ).select(RIDER_FIELDS);

    if (!order) {
        throw new ApiError(
            409,
            "This order is not out for delivery with you"
        );
    }

    sendUpdate(order);

    return order;
}

export async function handBackOrder(orderId: string, courierId: string) {
    checkIds(orderId, courierId);

    const order = await Order.findOneAndUpdate(
        {
            _id: orderId,
            orderType: "delivery",
            status: "out_for_delivery",
            courierId
        },
        {
            $set: {
                status: "ready_for_pickup",
                courierId: null,
                riderLocation: null
            },
            $push: {
                statusHistory: {
                    status: "ready_for_pickup",
                    note: "Handed back by rider",
                    changedBy: courierId,
                    changedAt: new Date()
                }
            }
        },
        { returnDocument: "after" }
    ).select("orderNumber status");

    if (!order) {
        throw new ApiError(
            409,
            "This order is not out for delivery with you"
        );
    }

    sendUpdate(order);

    return order;
}

export async function countOpenDeliveries(courierId: string) {
    return Order.countDocuments({
        courierId,
        status: "out_for_delivery"
    });
}

import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import {
    Order,
    ORDER_STATUSES,
    ORDER_TYPES,
    PLACED_ORDERS,
    type OrderStatus,
    type OrderType,
    type PaymentMethod
} from "./order.model";
import { generateTrackingToken } from "./order.service";
import { User } from "../users/user.model";

const HIDDEN_FIELDS = "-idempotencyKey -guestId -trackingTokenHash";

type GetOrdersOptions = {
    status?: string;
    orderType?: string;
    limit?: number;
    needsRefund?: boolean;
};

type WithRider = { courierId?: mongoose.Types.ObjectId | null };

async function addRiders<T extends WithRider>(orders: T[]) {
    const ids = orders.flatMap(order => order.courierId ?? []);

    if (ids.length === 0) {
        return orders.map(order => ({ ...order, rider: null }));
    }

    const riders = await User.find({ _id: { $in: ids } })
        .select("firstName lastName phone")
        .lean();

    return orders.map(order => {
        const rider = riders.find(
            user => String(user._id) === String(order.courierId)
        );

        return {
            ...order,
            rider: rider
                ? {
                    name: `${rider.firstName} ${rider.lastName}`,
                    phone: rider.phone
                }
                : null
        };
    });
}

export async function getOrders(options: GetOrdersOptions = {}) {
    const filter: {
        $or?: object[];
        status?: { $in: OrderStatus[] };
        orderType?: OrderType;
        paymentMethod?: PaymentMethod;
        paymentStatus?: string;
    } = {};

    if (options.status) {
        const statuses = options.status.split(",").map(s => s.trim());

        for (const status of statuses) {
            if (!ORDER_STATUSES.includes(status as OrderStatus)) {
                throw new ApiError(400, "Invalid order status");
            }
        }

        filter.status = { $in: statuses as OrderStatus[] };
    }

    if (options.orderType) {
        if (!ORDER_TYPES.includes(options.orderType as OrderType)) {
            throw new ApiError(400, "Invalid order type");
        }

        filter.orderType = options.orderType as OrderType;
    }

    if (options.needsRefund) {
        filter.paymentMethod = "online";
        filter.$or = [
            {
                status: { $in: ["rejected", "cancelled"] },
                paymentStatus: "paid"
            },
            { extraPayments: { $elemMatch: { refundedAt: null } } }
        ];
    }

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

    const orders = await Order.find({ ...filter, ...PLACED_ORDERS })
        .select(HIDDEN_FIELDS)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

    return addRiders(orders);
}

export async function getCustomerOrders(customerId: string) {
    if (!mongoose.isValidObjectId(customerId)) {
        throw new ApiError(400, "Invalid customer ID");
    }

    const orders = await Order.find({ customerId })
        .select("-guestId -trackingTokenHash -courierId -riderLocation -extraPayments -statusHistory.changedBy")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

    return orders.map(({ idempotencyKey, ...order }) => ({
        ...order,
        trackingToken: idempotencyKey
            ? generateTrackingToken(idempotencyKey)
            : null
    }));
}

export async function getOrderDetails(orderId: string) {
    if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError(400, "Invalid order ID");
    }

    const order = await Order.findById(orderId)
        .select(HIDDEN_FIELDS)
        .lean();

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    return order;
}

import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import {
    Order,
    ORDER_STATUSES,
    ORDER_TYPES,
    type OrderStatus,
    type OrderType
} from "./order.model";

const HIDDEN_FIELDS = "-idempotencyKey -guestId -trackingTokenHash";

type GetOrdersOptions = {
    status?: string;
    orderType?: string;
    limit?: number;
};

export async function getOrders(options: GetOrdersOptions = {}) {
    const filter: {
        status?: { $in: OrderStatus[] };
        orderType?: OrderType;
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

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

    return Order.find(filter)
        .select(HIDDEN_FIELDS)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
}

export async function getCustomerOrders(customerId: string) {
    if (!mongoose.isValidObjectId(customerId)) {
        throw new ApiError(400, "Invalid customer ID");
    }

    return Order.find({ customerId })
        .select(HIDDEN_FIELDS)
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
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

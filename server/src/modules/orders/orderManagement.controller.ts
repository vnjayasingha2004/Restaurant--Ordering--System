import {
    getOrders,
    getOrderDetails,
    getCustomerOrders
} from "./orderManagement.service";
import { getSalesSummary } from "./orderSales.service";
import { markRefunded } from "../payments/payment.service";

import { ApiError } from "../../utils/ApiError";
import { asyncHandler } from "../../utils/asyncHandler";

export const getAll = asyncHandler(async (req, res) => {
    const { status, orderType, limit, refund } = req.query;

    if (
        (status !== undefined && typeof status !== "string") ||
        (orderType !== undefined && typeof orderType !== "string") ||
        (limit !== undefined && typeof limit !== "string")
    ) {
        throw new ApiError(400, "Invalid filters");
    }

    const orders = await getOrders({
        status,
        orderType,
        limit: limit ? Number(limit) || 50 : undefined,
        needsRefund: refund === "due"
    });

    res.status(200).json({
        success: true,
        message: "Orders retrieved successfully",
        data: orders
    });
});

export const getMyOrders = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    const orders = await getCustomerOrders(req.user.id);

    res.status(200).json({
        success: true,
        message: "Your orders retrieved successfully",
        data: orders
    });
});

export const getSales = asyncHandler(async (req, res) => {
    const { from, to } = req.query;

    if (typeof from !== "string" || typeof to !== "string") {
        throw new ApiError(400, "Choose the first and last date");
    }

    const summary = await getSalesSummary(from, to);

    res.status(200).json({
        success: true,
        message: "Sales summary retrieved successfully",
        data: summary
    });
});

export const setRefunded = asyncHandler(async (req, res) => {
    const order = await markRefunded(String(req.params.id));

    res.status(200).json({
        success: true,
        message: "Order marked as refunded",
        data: order
    });
});

export const getOne = asyncHandler(async (req, res) => {
    const orderId = req.params.id;

    if (typeof orderId !== "string" || !orderId) {
        throw new ApiError(400, "Invalid order ID");
    }

    const order = await getOrderDetails(orderId);

    res.status(200).json({
        success: true,
        message: "Order retrieved successfully",
        data: order
    });
});

import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import {
    getOrders,
    getOrderDetails,
    getCustomerOrders
} from "./orderManagement.service";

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

export const getAll = asyncHandler(async (req, res) => {
    const { status, orderType, limit } = req.query;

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
        limit: limit ? Number(limit) || 50 : undefined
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

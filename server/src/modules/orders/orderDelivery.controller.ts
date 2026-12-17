import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import {
    getDeliveries,
    pickUpOrder,
    markDelivered
} from "./orderDelivery.service";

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

function getRiderId(req: Request): string {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    return req.user.id;
}

function getOrderId(req: Request): string {
    const orderId = req.params.id;

    if (typeof orderId !== "string" || !orderId) {
        throw new ApiError(400, "Invalid order ID");
    }

    return orderId;
}

export const getMine = asyncHandler(async (req, res) => {
    const deliveries = await getDeliveries(getRiderId(req));

    res.status(200).json({
        success: true,
        message: "Deliveries retrieved successfully",
        data: deliveries
    });
});

export const pickUp = asyncHandler(async (req, res) => {
    const order = await pickUpOrder(getOrderId(req), getRiderId(req));

    res.status(200).json({
        success: true,
        message: "Order picked up",
        data: order
    });
});

export const deliver = asyncHandler(async (req, res) => {
    const order = await markDelivered(getOrderId(req), getRiderId(req));

    res.status(200).json({
        success: true,
        message: "Order delivered",
        data: order
    });
});

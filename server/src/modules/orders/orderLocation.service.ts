import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { Order } from "./order.model";

function isNumberBetween(value: unknown, min: number, max: number) {
    return typeof value === "number" &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max;
}

export async function updateRiderLocation(
    orderId: string,
    courierId: string,
    lat: unknown,
    lng: unknown
) {
    if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError(400, "Invalid order ID");
    }

    if (!mongoose.isValidObjectId(courierId)) {
        throw new ApiError(400, "Invalid rider ID");
    }

    if (!isNumberBetween(lat, -90, 90) || !isNumberBetween(lng, -180, 180)) {
        throw new ApiError(400, "Invalid location");
    }

    const updatedAt = new Date();

    const order = await Order.findOneAndUpdate(
        {
            _id: orderId,
            orderType: "delivery",
            status: "out_for_delivery",
            courierId
        },
        {
            $set: {
                riderLocation: { lat, lng, updatedAt }
            }
        },
        { returnDocument: "after" }
    ).select("orderNumber");

    if (!order) {
        throw new ApiError(
            409,
            "This order is not out for delivery with you"
        );
    }

    return {
        orderNumber: order.orderNumber,
        lat: lat as number,
        lng: lng as number,
        updatedAt: updatedAt.toISOString()
    };
}

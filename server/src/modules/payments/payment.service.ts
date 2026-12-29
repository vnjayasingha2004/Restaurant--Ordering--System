import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { Order } from "../orders/order.model";
import { hashToken } from "../orders/orderTracking.service";
import {
    notifyOrderCreated,
    notifyOrderStatusUpdated
} from "../../sockets/socket";
import {
    formatAmount,
    getPayHereConfig,
    isGenuineNotice,
    PAYHERE_CHARGED_BACK,
    PAYHERE_CURRENCY,
    PAYHERE_FAILED,
    PAYHERE_PAID,
    signCheckout,
    type PayHereNotice
} from "./payhere";

export const PAYMENT_MINUTES = 20;

const EXPIRED_REASON = "The payment wasn't finished in time.";

export function paymentDeadline(now = new Date()) {
    return new Date(now.getTime() + PAYMENT_MINUTES * 60 * 1000);
}

function getConfig() {
    const config = getPayHereConfig();

    if (!config) {
        throw new ApiError(503, "Online payment is not available right now");
    }

    return config;
}

function sendUpdate(order: {
    _id: unknown;
    orderNumber: string;
    orderType: string;
    status: string;
}) {
    notifyOrderStatusUpdated({
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        status: order.status,
        changedAt: new Date().toISOString()
    });
}

export async function startPayment(trackingToken: string) {
    const config = getConfig();
    const now = new Date();

    const order = await Order.findOneAndUpdate(
        {
            trackingTokenHash: hashToken(trackingToken),
            status: "awaiting_payment",
            payBy: { $gt: now }
        },
        {
            $set: {
                paymentStatus: "pending",
                payBy: paymentDeadline(now)
            }
        },
        { returnDocument: "after" }
    );

    if (!order) {
        throw new ApiError(409, "This order is not waiting for a payment");
    }

    const amount = formatAmount(order.totalAmount);
    const [firstName, ...otherNames] = order.customerName.split(/\s+/);
    const trackingPage = `${config.siteUrl}/track/${order.orderNumber}`;

    return {
        url: config.checkoutUrl,
        fields: {
            merchant_id: config.merchantId,
            return_url: `${trackingPage}?payment=done`,
            cancel_url: `${trackingPage}?payment=stopped`,
            notify_url: `${config.callbackUrl}/api/payments/payhere/notify`,
            order_id: order.orderNumber,
            items: `Lakeside Restaurant order ${order.orderNumber}`,
            currency: PAYHERE_CURRENCY,
            amount,
            first_name: firstName,
            last_name: otherNames.join(" ") || firstName,
            email: order.customerEmail,
            phone: order.customerPhone,
            address: order.deliveryAddress?.addressLine1 ?? "Collecting at the restaurant",
            city: order.deliveryAddress?.city ?? "Colombo",
            country: "Sri Lanka",
            hash: signCheckout(
                config.merchantId,
                order.orderNumber,
                amount,
                config.secret
            )
        }
    };
}

async function markPaid(notice: PayHereNotice) {
    const now = new Date();

    const payment = {
        paymentStatus: "paid",
        paymentId: notice.payment_id,
        paidAt: now
    };

    const order = await Order.findOneAndUpdate(
        {
            orderNumber: notice.order_id,
            status: "awaiting_payment"
        },
        {
            $set: { ...payment, status: "pending" },
            $push: {
                statusHistory: {
                    status: "pending",
                    note: "Paid online",
                    changedAt: now
                }
            }
        },
        { returnDocument: "after" }
    );

    if (order) {
        notifyOrderCreated({
            orderId: String(order._id),
            orderNumber: order.orderNumber,
            orderType: order.orderType,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt.toISOString()
        });
        sendUpdate(order);
        return;
    }

    const lateOrder = await Order.findOneAndUpdate(
        {
            orderNumber: notice.order_id,
            status: "cancelled",
            paidAt: null
        },
        { $set: payment },
        { returnDocument: "after" }
    );

    if (lateOrder) {
        console.warn(`Order ${lateOrder.orderNumber} was paid after it was cancelled. It needs a refund.`);
        sendUpdate(lateOrder);
        return;
    }

    const paidTwice = await Order.findOneAndUpdate(
        {
            orderNumber: notice.order_id,
            paidAt: { $ne: null },
            paymentId: { $ne: notice.payment_id },
            "extraPayments.paymentId": { $ne: notice.payment_id }
        },
        {
            $push: {
                extraPayments: {
                    paymentId: notice.payment_id,
                    receivedAt: now
                }
            }
        },
        { returnDocument: "after" }
    );

    if (paidTwice) {
        console.warn(`Order ${paidTwice.orderNumber} was paid twice. The second payment needs a refund.`);
        sendUpdate(paidTwice);
    }
}

export async function recordPayHereNotice(notice: PayHereNotice) {
    const config = getConfig();

    if (
        notice.merchant_id !== config.merchantId ||
        !isGenuineNotice(notice, config.secret)
    ) {
        throw new ApiError(400, "Payment message could not be verified");
    }

    const order = await Order.findOne({
        orderNumber: notice.order_id,
        paymentMethod: "online"
    })
        .select("totalAmount")
        .lean() as { totalAmount: number } | null;

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    if (
        notice.payhere_currency !== PAYHERE_CURRENCY ||
        Number(notice.payhere_amount) !== order.totalAmount
    ) {
        console.warn(`Payment for order ${notice.order_id} does not match its total`);
        throw new ApiError(400, "Payment does not match the order");
    }

    if (notice.status_code === PAYHERE_PAID) {
        await markPaid(notice);
    }

    if (notice.status_code === PAYHERE_FAILED) {
        const failed = await Order.findOneAndUpdate(
            {
                orderNumber: notice.order_id,
                status: "awaiting_payment"
            },
            { $set: { paymentStatus: "failed" } },
            { returnDocument: "after" }
        );

        if (failed) sendUpdate(failed);
    }

    if (notice.status_code === PAYHERE_CHARGED_BACK) {
        const extra = await Order.updateOne(
            {
                orderNumber: notice.order_id,
                "extraPayments.paymentId": notice.payment_id
            },
            { $set: { "extraPayments.$.refundedAt": new Date() } }
        );

        if (extra.matchedCount === 0) {
            await Order.updateOne(
                {
                    orderNumber: notice.order_id,
                    paidAt: { $ne: null }
                },
                { $set: { paymentStatus: "refunded" } }
            );
        }
    }
}

export async function markRefunded(orderId: string) {
    if (!mongoose.isValidObjectId(orderId)) {
        throw new ApiError(400, "Invalid order ID");
    }

    const extras = await Order.updateOne(
        {
            _id: orderId,
            extraPayments: { $elemMatch: { refundedAt: null } }
        },
        { $set: { "extraPayments.$[open].refundedAt": new Date() } },
        { arrayFilters: [{ "open.refundedAt": null }] }
    );

    const stopped = await Order.updateOne(
        {
            _id: orderId,
            paymentMethod: "online",
            paymentStatus: "paid",
            status: { $in: ["rejected", "cancelled"] }
        },
        { $set: { paymentStatus: "refunded" } }
    );

    const order = extras.modifiedCount + stopped.modifiedCount > 0
        ? await Order.findById(orderId)
            .select("orderNumber orderType status paymentStatus")
        : null;

    if (!order) {
        throw new ApiError(409, "This order does not need a refund");
    }

    sendUpdate(order);

    return order;
}

export async function cancelUnpaidOrders(now = new Date()) {
    const filter = {
        status: "awaiting_payment",
        payBy: { $lte: now }
    };

    const expired = await Order.find(filter).select("_id").limit(200).lean();

    for (const { _id } of expired) {
        const order = await Order.findOneAndUpdate(
            { ...filter, _id },
            {
                $set: {
                    status: "cancelled",
                    rejectionReason: EXPIRED_REASON
                },
                $push: {
                    statusHistory: {
                        status: "cancelled",
                        note: "Not paid in time",
                        changedAt: now
                    }
                }
            },
            { returnDocument: "after" }
        );

        if (order) sendUpdate(order);
    }
}

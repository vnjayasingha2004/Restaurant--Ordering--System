import "dotenv/config";
import mongoose from "mongoose";

import { Order } from "../modules/orders/order.model";
import {
    formatAmount,
    getPayHereConfig,
    PAYHERE_CURRENCY,
    signNotice
} from "../modules/payments/payhere";

const RESULTS: Record<string, string> = { paid: "2", failed: "-2" };

async function main() {
    const [result = "paid", orderNumber] = process.argv.slice(2);
    const config = getPayHereConfig();
    const uri = process.env.MONGODB_URI;

    if (process.env.NODE_ENV === "production" || process.env.PAYHERE_MODE === "live") {
        throw new Error("This only works in PayHere's test mode, on your own computer.");
    }

    if (!config || !uri) {
        throw new Error("Set PAYHERE_MERCHANT_ID, PAYHERE_MERCHANT_SECRET and MONGODB_URI in server/.env.");
    }

    if (!RESULTS[result]) {
        throw new Error("Use: npm run pay:test -- paid (or failed), then an order number if you like.");
    }

    await mongoose.connect(uri);

    const order = await Order.findOne({
        status: "awaiting_payment",
        ...(orderNumber ? { orderNumber } : {})
    }).sort({ createdAt: -1 });

    if (!order) {
        throw new Error("No order is waiting for a payment.");
    }

    const notice = {
        merchant_id: config.merchantId,
        order_id: order.orderNumber,
        payhere_amount: formatAmount(order.totalAmount),
        payhere_currency: PAYHERE_CURRENCY,
        status_code: RESULTS[result]
    };

    const response = await fetch(
        `http://localhost:${process.env.PORT || 5000}/api/payments/payhere/notify`,
        {
            method: "POST",
            body: new URLSearchParams({
                ...notice,
                payment_id: `test-${Date.now()}`,
                md5sig: signNotice(notice, config.secret)
            })
        }
    );

    if (!response.ok) {
        throw new Error(`The server answered ${response.status}.`);
    }

    console.log(`Order ${order.orderNumber} is now marked as ${result} (pretend payment).`);
}

main()
    .catch(error => {
        console.error((error as Error).message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());

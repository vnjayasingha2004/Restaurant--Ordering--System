import { createHash, timingSafeEqual } from "node:crypto";

export const PAYHERE_CURRENCY = "LKR";

export const PAYHERE_PAID = "2";
export const PAYHERE_FAILED = "-2";
export const PAYHERE_CHARGED_BACK = "-3";

const CHECKOUT_URLS = {
    sandbox: "https://sandbox.payhere.lk/pay/checkout",
    live: "https://www.payhere.lk/pay/checkout"
};

export type PayHereNotice = {
    merchant_id: string;
    order_id: string;
    payment_id: string;
    payhere_amount: string;
    payhere_currency: string;
    status_code: string;
    md5sig: string;
};

function md5(text: string) {
    return createHash("md5").update(text).digest("hex").toUpperCase();
}

export function getPayHereConfig() {
    const merchantId = process.env.PAYHERE_MERCHANT_ID?.trim();
    const secret = process.env.PAYHERE_MERCHANT_SECRET?.trim();

    if (!merchantId || !secret) {
        return null;
    }

    const siteUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const callbackUrl = process.env.PAYHERE_CALLBACK_URL?.trim() || siteUrl;

    return {
        merchantId,
        secret,
        siteUrl: siteUrl.replace(/\/$/, ""),
        callbackUrl: callbackUrl.replace(/\/$/, ""),
        checkoutUrl: process.env.PAYHERE_MODE === "live"
            ? CHECKOUT_URLS.live
            : CHECKOUT_URLS.sandbox
    };
}

export function isOnlinePaymentReady() {
    return getPayHereConfig() !== null;
}

export function formatAmount(rupees: number) {
    return rupees.toFixed(2);
}

export function signCheckout(
    merchantId: string,
    orderId: string,
    amount: string,
    secret: string
) {
    return md5(merchantId + orderId + amount + PAYHERE_CURRENCY + md5(secret));
}

export function signNotice(
    notice: Omit<PayHereNotice, "md5sig" | "payment_id">,
    secret: string
) {
    return md5(
        notice.merchant_id +
        notice.order_id +
        notice.payhere_amount +
        notice.payhere_currency +
        notice.status_code +
        md5(secret)
    );
}

export function isGenuineNotice(notice: PayHereNotice, secret: string) {
    const expected = Buffer.from(signNotice(notice, secret));
    const received = Buffer.from(notice.md5sig.toUpperCase());

    return expected.length === received.length &&
        timingSafeEqual(expected, received);
}

import { z } from "zod";

export const payHereNoticeSchema = z.object({
    merchant_id: z.string().min(1).max(50),
    order_id: z.string().min(1).max(60),
    payment_id: z.string().max(60).default(""),
    payhere_amount: z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),
    payhere_currency: z.string().length(3),
    status_code: z.string().regex(/^-?\d$/),
    md5sig: z.string().regex(/^[a-fA-F0-9]{32}$/)
});

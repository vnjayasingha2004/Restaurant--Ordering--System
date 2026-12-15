
import { z } from "zod";

import { ORDER_STATUSES } from "./order.model";

export const updateOrderStatusSchema = z.object({
    status: z.enum(ORDER_STATUSES),

    note: z.string()
        .trim()
        .max(500)
        .optional()
}).strict();

export type UpdateOrderStatusBody = z.infer<
    typeof updateOrderStatusSchema
>;


import { z } from "zod";

const isoDateTime = z.string().refine(
    (value) =>
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
        && !Number.isNaN(Date.parse(value)),
    "A valid date and timezone are required"
);

export const createReservationSchema = z.object({
    tableId: z.string().regex(
        /^[0-9a-fA-F]{24}$/,
        "Invalid table ID"
    ),

    startTime: isoDateTime,

    durationMinutes: z.union([
        z.literal(60),
        z.literal(90),
        z.literal(120),
        z.literal(180),
        z.literal(240)
    ]),

    guestCount: z.number().int().min(1).max(6),

    notes: z.string().trim().max(500).optional(),

    cellarPick: z.string().trim().max(80).optional()
});

export const phoneReservationSchema = createReservationSchema.extend({
    guestName: z.string().trim().min(2).max(100),

    guestPhone: z.string().trim().regex(
        /^\+?[0-9][0-9\s-]{5,18}[0-9]$/,
        "Enter a valid phone number"
    )
});

export const moveTableSchema = z.object({
    tableId: z.string().regex(
        /^[0-9a-fA-F]{24}$/,
        "Invalid table ID"
    )
}).strict();

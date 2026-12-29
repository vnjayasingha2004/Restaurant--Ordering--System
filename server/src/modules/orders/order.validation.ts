
import { z } from "zod";
import { PAYMENT_METHODS } from "./order.model";

const orderItemSchema = z.object({
    menuItemId: z.string()
        .trim()
        .min(1)
        .max(120),

    optionIds: z.array(
        z.string().trim().min(1).max(100)
    )
        .max(30)
        .optional(),

    quantity: z.number()
        .int()
        .min(1)
        .max(20)
}).strict();

const deliveryAddressSchema = z.object({
    addressLine1: z.string()
        .trim()
        .min(3)
        .max(200),

    addressLine2: z.string()
        .trim()
        .max(200)
        .optional(),

    city: z.string()
        .trim()
        .min(2)
        .max(100),

    district: z.string()
        .trim()
        .min(2)
        .max(100),

    postalCode: z.string()
        .trim()
        .max(20)
        .optional(),

    deliveryInstructions: z.string()
        .trim()
        .max(500)
        .optional(),

    location: z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180)
    }).strict().optional()
}).strict();

export const createOrderSchema = z.object({
    customerName: z.string()
        .trim()
        .min(2)
        .max(100),

    customerPhone: z.string()
        .trim()
        .regex(
            /^\+?[0-9][0-9\s-]{5,18}[0-9]$/,
            "Enter a valid phone number"
        ),

    items: z.array(orderItemSchema)
        .min(1)
        .max(50),

    orderType: z.enum(["delivery", "takeaway"]),

    customerEmail: z.email("Enter a valid email address")
        .max(254)
        .optional(),

    paymentMethod: z.enum(PAYMENT_METHODS),

    expectedTotal: z.number()
        .int()
        .min(0)
        .optional(),

    deliveryAddress: deliveryAddressSchema.optional(),

    notes: z.string()
        .trim()
        .max(500)
        .optional()
}).strict().superRefine((data, ctx) => {
    if (
        data.orderType === "delivery" &&
        !data.deliveryAddress
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["deliveryAddress"],
            message: "Delivery address is required"
        });
    }

    if (
        data.orderType === "delivery" &&
        data.deliveryAddress &&
        !data.deliveryAddress.location
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["deliveryAddress", "location"],
            message: "Put a pin on the map for the delivery"
        });
    }

    if (
        data.orderType !== "delivery" &&
        data.deliveryAddress
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["deliveryAddress"],
            message: "Delivery address is only allowed for delivery orders"
        });
    }
});

export type CreateOrderBody = z.infer<
    typeof createOrderSchema
>;

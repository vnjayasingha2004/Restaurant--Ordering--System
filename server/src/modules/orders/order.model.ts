import mongoose, { Schema } from "mongoose";

export const ORDER_TYPES = [
    "delivery",
    "takeaway",
    "dine_in"
] as const;

export const ORDER_STATUSES = [
    "awaiting_payment",
    "pending",
    "accepted",
    "preparing",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered",
    "ready_for_collection",
    "collected",
    "ready",
    "served",
    "rejected",
    "cancelled"
] as const;

export const PAYMENT_METHODS = [
    "cash",
    "card",
    "online"
] as const;

export const PAYMENT_STATUSES = [
    "pending",
    "paid",
    "failed",
    "refunded"
] as const;

export type OrderType = typeof ORDER_TYPES[number];
export type OrderStatus = typeof ORDER_STATUSES[number];
export type PaymentMethod = typeof PAYMENT_METHODS[number];

export const PLACED_ORDERS = {
    $or: [
        { paymentMethod: { $ne: "online" as const } },
        { paidAt: { $ne: null } }
    ]
};

const selectedOptionSchema = new Schema({
    groupId: {
        type: String,
        required: true
    },

    groupName: {
        type: String,
        required: true
    },

    optionId: {
        type: String,
        required: true
    },

    optionName: {
        type: String,
        required: true
    },

    priceDelta: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    }
}, {
    _id: false
});

const orderItemSchema = new Schema({
    menuItemId: {
        type: String,
        required: true,
        trim: true
    },

    name: {
        type: String,
        required: true,
        trim: true
    },

    mealPeriod: {
        type: String,
        enum: [
            "breakfast",
            "lunch",
            "dinner",
            "all_day"
        ],
        required: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 1,
        max: 20,
        validate: Number.isInteger
    },

    basePrice: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },

    selectedOptions: {
        type: [selectedOptionSchema],
        default: []
    },

    unitPrice: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },

    lineTotal: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    }
}, {
    _id: false
});

const locationSchema = new Schema({
    lat: {
        type: Number,
        required: true,
        min: -90,
        max: 90
    },

    lng: {
        type: Number,
        required: true,
        min: -180,
        max: 180
    }
}, {
    _id: false
});

const riderLocationSchema = new Schema({
    lat: {
        type: Number,
        required: true,
        min: -90,
        max: 90
    },

    lng: {
        type: Number,
        required: true,
        min: -180,
        max: 180
    },

    updatedAt: {
        type: Date,
        required: true
    }
}, {
    _id: false
});

const deliveryAddressSchema = new Schema({
    addressLine1: {
        type: String,
        trim: true,
        required: true,
        maxlength: 200
    },

    addressLine2: {
        type: String,
        trim: true,
        default: "",
        maxlength: 200
    },

    city: {
        type: String,
        trim: true,
        required: true,
        maxlength: 100
    },

    district: {
        type: String,
        trim: true,
        required: true,
        maxlength: 100
    },

    postalCode: {
        type: String,
        trim: true,
        default: ""
    },

    deliveryInstructions: {
        type: String,
        trim: true,
        default: "",
        maxlength: 500
    },

    location: {
        type: locationSchema,
        default: undefined
    }
}, {
    _id: false
});

const statusHistorySchema = new Schema({
    status: {
        type: String,
        enum: ORDER_STATUSES,
        required: true
    },

    note: {
        type: String,
        trim: true,
        default: ""
    },

    changedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    changedAt: {
        type: Date,
        default: Date.now
    }
}, {
    _id: false
});

const extraPaymentSchema = new Schema({
    paymentId: {
        type: String,
        required: true,
        trim: true,
        maxlength: 60
    },

    receivedAt: {
        type: Date,
        default: Date.now
    },

    refundedAt: {
        type: Date,
        default: null
    }
}, {
    _id: false
});

const orderSchema = new Schema({
    orderNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    customerId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    guestId: {
        type: String,
        trim: true,
        minlength: 36,
        maxlength: 36,
        match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        default: undefined
    },

    customerName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    customerPhone: {
        type: String,
        required: true,
        trim: true,
        maxlength: 20
    },

    customerEmail: {
        type: String,
        trim: true,
        maxlength: 254,
        default: undefined
    },

    trackingTokenHash: {
        type: String,
        required: true,
        unique: true,
        select: false
    },

    items: {
        type: [orderItemSchema],
        required: true,
        validate: {
            validator: (items: unknown[]) =>
                Array.isArray(items) && items.length > 0,
            message: "An order must contain at least one item"
        }
    },

    orderType: {
        type: String,
        enum: ORDER_TYPES,
        required: true
    },

    reservationId: {
        type: Schema.Types.ObjectId,
        ref: "Reservation",
        default: null
    },

    deliveryAddress: {
        type: deliveryAddressSchema,
        default: undefined
    },

    courierId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    riderLocation: {
        type: riderLocationSchema,
        default: null
    },

    subtotal: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },

    deliveryFee: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isSafeInteger
    },

    totalAmount: {
        type: Number,
        required: true,
        min: 0,
        validate: Number.isSafeInteger
    },

    paymentMethod: {
        type: String,
        enum: PAYMENT_METHODS,
        required: true
    },

    paymentStatus: {
        type: String,
        enum: PAYMENT_STATUSES,
        default: "pending"
    },

    paidAt: {
        type: Date,
        default: null
    },

    paymentId: {
        type: String,
        trim: true,
        maxlength: 60,
        default: undefined
    },

    extraPayments: {
        type: [extraPaymentSchema],
        default: []
    },

    payBy: {
        type: Date,
        default: null
    },

    status: {
        type: String,
        enum: ORDER_STATUSES,
        default: "pending"
    },

    completedAt: {
        type: Date,
        default: null
    },

    statusHistory: {
        type: [statusHistorySchema],
        default: []
    },

    notes: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ""
    },

    rejectionReason: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ""
    },

    idempotencyKey: {
        type: String,
        trim: true,
        default: undefined
    }
}, {
    timestamps: true
});

orderSchema.pre("validate", function () {
    if (!this.customerId && !this.guestId) {
        this.invalidate(
            "guestId",
            "A customer account or guest ID is required"
        );
    }

    if (
        this.orderType === "delivery" &&
        !this.deliveryAddress
    ) {
        this.invalidate(
            "deliveryAddress",
            "Delivery address is required"
        );
    }

    if (
        this.orderType !== "delivery" &&
        this.deliveryAddress
    ) {
        this.invalidate(
            "deliveryAddress",
            "Delivery address is only allowed for delivery orders"
        );
    }

    if (
        this.orderType !== "dine_in" &&
        this.reservationId
    ) {
        this.invalidate(
            "reservationId",
            "Reservation is only allowed for dine-in orders"
        );
    }
});

orderSchema.index({
    customerId: 1,
    createdAt: -1
});

orderSchema.index({
    guestId: 1,
    createdAt: -1
});

orderSchema.index({
    status: 1,
    createdAt: -1
});

orderSchema.index({
    status: 1,
    completedAt: 1
});

orderSchema.index({
    "items.menuItemId": 1,
    status: 1,
    createdAt: -1
});

orderSchema.index({
    courierId: 1,
    status: 1
});

orderSchema.index(
    { idempotencyKey: 1 },
    {
        unique: true,
        sparse: true
    }
);

export const Order =
    mongoose.models.Order ||
    mongoose.model("Order", orderSchema);

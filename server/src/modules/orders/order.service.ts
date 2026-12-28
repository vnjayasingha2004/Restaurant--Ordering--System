import mongoose from "mongoose";
import {
    createHash,
    createHmac,
    randomBytes
} from "node:crypto";

import { ApiError } from "../../utils/ApiError";
import { Category } from "../categories/category.model";
import { MenuItem } from "../menu/menu.model";
import { getOrderableMenuPeriods } from "../menu/mealSchedule";
import { DELIVERY_RADIUS_KM, isInsideDeliveryArea } from "./deliveryArea";
import { Order, PAYMENT_METHODS } from "./order.model";
import { isOnlinePaymentReady } from "../payments/payhere";
import { paymentDeadline } from "../payments/payment.service";
import { notifyOrderCreated } from "../../sockets/socket";

import type { OrderType, PaymentMethod } from "./order.model";

type CreateOrderInput = {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;

    items: {
        menuItemId: string;
        optionIds?: string[];
        quantity: number;
    }[];

    orderType: OrderType;
    paymentMethod: PaymentMethod;
    expectedTotal?: number;

    deliveryAddress?: {
        addressLine1: string;
        addressLine2?: string;
        city: string;
        district: string;
        postalCode?: string;
        deliveryInstructions?: string;
        location?: {
            lat: number;
            lng: number;
        };
    };

    notes?: string;
};

type StoredOption = {
    id: string;
    name: string;
    priceDelta: number;
    isAvailable: boolean;
};

type StoredOptionGroup = {
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: StoredOption[];
};

type StoredMenuItem = {
    itemId: string;
    name: string;
    categoryId: mongoose.Types.ObjectId;
    price: number;
    mealPeriod: string;
    optionGroups: StoredOptionGroup[];
};

function validateGuestId(guestId: string): void {
    const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(guestId)) {
        throw new ApiError(400, "Invalid guest ID");
    }
}

function getTrackingSecret(): string {
    const secret = process.env.ORDER_TRACKING_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error(
            "ORDER_TRACKING_SECRET must contain at least 32 characters"
        );
    }

    return secret;
}

export function generateTrackingToken(scopedKey: string): string {
    return createHmac("sha256", getTrackingSecret())
        .update(scopedKey)
        .digest("hex");
}

function hashTrackingToken(token: string): string {
    return createHash("sha256")
        .update(token)
        .digest("hex");
}

function generateOrderNumber(): string {
    const date = new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, "");

    const random = randomBytes(4)
        .toString("hex")
        .toUpperCase();

    return `LS-${date}-${random}`;
}

export function getDeliveryFee(): number {
    const fee = Number(process.env.DELIVERY_FEE_LKR ?? 0);

    if (!Number.isSafeInteger(fee) || fee < 0) {
        throw new Error(
            "Invalid DELIVERY_FEE_LKR configuration"
        );
    }

    return fee;
}

function validateSelectedOptions(
    groups: StoredOptionGroup[],
    selectedIds: string[]
) {
    if (new Set(selectedIds).size !== selectedIds.length) {
        throw new ApiError(
            400,
            "Duplicate menu options selected"
        );
    }

    const selectedOptions = [];
    const matchedIds = new Set<string>();

    for (const group of groups ?? []) {
        const selected = (group.options ?? []).filter(
            option => selectedIds.includes(option.id)
        );

        if (
            selected.length < group.minSelect ||
            selected.length > group.maxSelect
        ) {
            throw new ApiError(
                400,
                `Invalid selections for ${group.name}`
            );
        }

        for (const option of selected) {
            if (!option.isAvailable) {
                throw new ApiError(
                    409,
                    `${option.name} is currently unavailable`
                );
            }

            if (
                !Number.isSafeInteger(option.priceDelta) ||
                option.priceDelta < 0
            ) {
                throw new ApiError(
                    500,
                    "Invalid menu option price configuration"
                );
            }

            matchedIds.add(option.id);

            selectedOptions.push({
                groupId: group.id,
                groupName: group.name,
                optionId: option.id,
                optionName: option.name,
                priceDelta: option.priceDelta
            });
        }
    }

    if (matchedIds.size !== selectedIds.length) {
        throw new ApiError(
            400,
            "Invalid menu option selected"
        );
    }

    return selectedOptions;
}

async function unavailableDishes(itemIds: string[]) {
    const dishes = await MenuItem.find({
        itemId: { $in: itemIds },
        isActive: true
    })
        .select("name")
        .lean() as unknown as { name: string }[];

    const names = dishes.map(dish => dish.name).join(", ");

    return new ApiError(
        409,
        names
            ? `Not available right now: ${names}. Take it out of your order to continue.`
            : "A dish in your order is no longer on the menu. Take it out to continue."
    );
}

export async function createOrder(
    guestId: string,
    input: CreateOrderInput,
    idempotencyKey: string,
    customerId: string | null = null
) {
    validateGuestId(guestId);

    if (
        typeof input.customerName !== "string" ||
        input.customerName.trim().length < 2 ||
        input.customerName.trim().length > 100
    ) {
        throw new ApiError(400, "Invalid customer name");
    }

    if (
        typeof input.customerPhone !== "string" ||
        !/^\+?[0-9\s-]{7,20}$/.test(input.customerPhone.trim())
    ) {
        throw new ApiError(400, "Invalid customer phone number");
    }

    const key = idempotencyKey?.trim();

    if (!key || key.length < 8 || key.length > 100) {
        throw new ApiError(
            400,
            "A valid checkout idempotency key is required"
        );
    }

    const scopedKey = `${guestId}:${key}`;

    const trackingToken = generateTrackingToken(scopedKey);

    const trackingTokenHash = hashTrackingToken(
        trackingToken
    );

    const existingOrder = await Order.findOne({
        guestId,
        idempotencyKey: scopedKey
    });

    if (existingOrder) {
        return {
            order: existingOrder,
            trackingToken
        };
    }

    if (
        !Array.isArray(input.items) ||
        input.items.length === 0 ||
        input.items.length > 50
    ) {
        throw new ApiError(400, "Invalid order items");
    }

    for (const item of input.items) {
        if (
            typeof item.menuItemId !== "string" ||
            !item.menuItemId.trim() ||
            !Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 20 ||
            !Array.isArray(item.optionIds ?? []) ||
            !(item.optionIds ?? []).every(
                id => typeof id === "string"
            )
        ) {
            throw new ApiError(400, "Invalid order item");
        }
    }

    if (
        !["delivery", "takeaway"].includes(
            input.orderType
        )
    ) {
        throw new ApiError(400, "Invalid order type");
    }

    if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
        throw new ApiError(400, "Invalid payment method");
    }

    const paysOnline = input.paymentMethod === "online";

    if (paysOnline && !isOnlinePaymentReady()) {
        throw new ApiError(
            409,
            "Online payment is not available right now. Choose cash or card."
        );
    }

    if (paysOnline && !input.customerEmail) {
        throw new ApiError(400, "Add an email address for the receipt");
    }

    if (
        input.notes !== undefined &&
        (
            typeof input.notes !== "string" ||
            input.notes.length > 500
        )
    ) {
        throw new ApiError(400, "Invalid order notes");
    }

    if (
        input.orderType === "delivery" &&
        !input.deliveryAddress
    ) {
        throw new ApiError(
            400,
            "Delivery address is required"
        );
    }

    if (
        input.orderType !== "delivery" &&
        input.deliveryAddress
    ) {
        throw new ApiError(
            400,
            "Delivery address is only valid for delivery orders"
        );
    }

    if (
        input.orderType === "delivery" &&
        !input.deliveryAddress?.location
    ) {
        throw new ApiError(400, "Put a pin on the map for the delivery");
    }

    if (
        input.deliveryAddress?.location &&
        !isInsideDeliveryArea(input.deliveryAddress.location)
    ) {
        throw new ApiError(
            400,
            `We only deliver within ${DELIVERY_RADIUS_KM} km of the restaurant`
        );
    }

    const now = new Date();

    const orderablePeriods =
        getOrderableMenuPeriods(now);

    if (orderablePeriods.length === 0) {
        throw new ApiError(
            409,
            "The restaurant is currently closed for ordering"
        );
    }

    const requestedIds = [
        ...new Set(
            input.items.map(item => item.menuItemId.trim())
        )
    ];

    const storedItems = await MenuItem.find({
        itemId: {
            $in: requestedIds
        },
        isActive: true,
        isAvailable: true,
        mealPeriod: {
            $in: orderablePeriods
        }
    }).lean() as unknown as StoredMenuItem[];

    const menuMap = new Map(
        storedItems.map(item => [
            item.itemId,
            item
        ])
    );

    if (menuMap.size !== requestedIds.length) {
        throw await unavailableDishes(
            requestedIds.filter(id => !menuMap.has(id))
        );
    }

    const activeCategories = await Category.find({
        _id: {
            $in: storedItems.map(item => item.categoryId)
        },
        isActive: true
    })
        .select("_id")
        .lean();

    const activeCategoryIds = new Set(
        activeCategories.map(
            category => String(category._id)
        )
    );

    const hiddenItems = storedItems.filter(
        item => !activeCategoryIds.has(String(item.categoryId))
    );

    if (hiddenItems.length > 0) {
        throw await unavailableDishes(
            hiddenItems.map(item => item.itemId)
        );
    }

    let subtotal = 0;

    const orderItems = input.items.map(requestedItem => {
        const item = menuMap.get(
            requestedItem.menuItemId.trim()
        );

        if (!item) {
            throw new ApiError(
                409,
                "Menu item unavailable"
            );
        }

        const selectedOptions = validateSelectedOptions(
            item.optionGroups ?? [],
            requestedItem.optionIds ?? []
        );

        const basePrice = item.price;

        if (
            !Number.isSafeInteger(basePrice) ||
            basePrice < 0
        ) {
            throw new ApiError(
                500,
                "Invalid menu item price configuration"
            );
        }

        const optionTotal = selectedOptions.reduce(
            (sum, option) => sum + option.priceDelta,
            0
        );

        const unitPrice = basePrice + optionTotal;

        const lineTotal =
            unitPrice * requestedItem.quantity;

        if (
            !Number.isSafeInteger(unitPrice) ||
            !Number.isSafeInteger(lineTotal)
        ) {
            throw new ApiError(
                400,
                "Order total is too large"
            );
        }

        subtotal += lineTotal;

        return {
            menuItemId: item.itemId,
            name: item.name,
            mealPeriod: item.mealPeriod,
            quantity: requestedItem.quantity,
            basePrice,
            selectedOptions,
            unitPrice,
            lineTotal
        };
    });

    if (!Number.isSafeInteger(subtotal)) {
        throw new ApiError(
            400,
            "Order subtotal is too large"
        );
    }

    const deliveryFee =
        input.orderType === "delivery"
            ? getDeliveryFee()
            : 0;

    const totalAmount = subtotal + deliveryFee;

    if (!Number.isSafeInteger(totalAmount)) {
        throw new ApiError(
            400,
            "Order total is too large"
        );
    }

    if (
        input.expectedTotal !== undefined &&
        input.expectedTotal !== totalAmount
    ) {
        throw new ApiError(
            409,
            `A price has changed. Your order now comes to Rs. ${totalAmount.toLocaleString("en-US")}. Check it, then place it again.`
        );
    }

    const firstStatus = paysOnline ? "awaiting_payment" : "pending";

    const orderData = {
        orderNumber: generateOrderNumber(),

        customerId,
        guestId,

        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),

        customerEmail: paysOnline ? input.customerEmail : undefined,

        trackingTokenHash,

        items: orderItems,

        orderType: input.orderType,
        reservationId: null,

        deliveryAddress: input.deliveryAddress,

        subtotal,
        deliveryFee,
        totalAmount,

        paymentMethod: input.paymentMethod,
        paymentStatus: "pending",

        payBy: paysOnline ? paymentDeadline(now) : null,

        status: firstStatus,

        statusHistory: [{
            status: firstStatus,
            note: "Guest order placed",
            changedAt: now
        }],

        notes: input.notes?.trim() ?? "",

        idempotencyKey: scopedKey
    };

    try {
        const order = await Order.create(orderData);

        if (!paysOnline) {
            notifyOrderCreated({
                orderId: String(order._id),
                orderNumber: order.orderNumber,
                orderType: order.orderType,
                totalAmount: order.totalAmount,
                createdAt: order.createdAt.toISOString()
            });
        }

        return {
            order,
            trackingToken
        };
    } catch (error) {
        const mongoError = error as {
            code?: number;
        };

        if (mongoError.code === 11000) {
            const existing = await Order.findOne({
                guestId,
                idempotencyKey: scopedKey
            });

            if (existing) {
                return {
                    order: existing,
                    trackingToken
                };
            }
        }

        throw error;
    }
}

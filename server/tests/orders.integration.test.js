
require("dotenv").config();

const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");

jest.mock("../dist/modules/menu/mealSchedule", () => {
    const actual = jest.requireActual(
        "../dist/modules/menu/mealSchedule"
    );

    return {
        ...actual,
        getOrderableMenuPeriods: jest.fn(() => [
            "breakfast",
            "all_day"
        ])
    };
});

const { Order } = require("../dist/modules/orders/order.model");
const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");

const { createOrder } = require("../dist/modules/orders/order.service");

const {
    getOrderTracking
} = require("../dist/modules/orders/orderTracking.service");

const {
    updateOrderStatus
} = require("../dist/modules/orders/orderStatus.service");

const {
    getWeeklyBestSellers
} = require("../dist/modules/orders/orderPopularity.service");

const {
    getMenu
} = require("../dist/modules/menu/menu.service");

const {
    getMostOrderedByGuest
} = require("../dist/modules/orders/orderPersonalization.service");

jest.setTimeout(30000);

const createdGuestIds = [];
const createdCategoryIds = [];
const createdMenuItemIds = [];

function createGuestId() {
    const guestId = randomUUID();

    createdGuestIds.push(guestId);

    return guestId;
}

function createCheckoutInput(menuItemId, overrides = {}) {
    return {
        customerName: "Integration Test Customer",
        customerPhone: "+94771234567",

        items: [
            {
                menuItemId,
                optionIds: ["extra-egg"],
                quantity: 2
            }
        ],

        orderType: "takeaway",
        paymentMethod: "cash",

        ...overrides
    };
}

async function createTestMenuItem() {
    const category = await Category.create({
        name: "Integration Test Category",
        slug: `order-test-${randomUUID()}`,
        description: "Test category",
        sortOrder: 0,
        isActive: true
    });

    createdCategoryIds.push(category._id);

    const itemId = `order-test-${randomUUID()}`;

    const menuItem = await MenuItem.create({
        itemId,

        name: "Integration Test Chicken Kottu",

        description: "Test menu item",

        categoryId: category._id,

        price: 900,

        mealPeriod: "breakfast",

        spiceLevel: "medium",

        isAvailable: true,

        isActive: true,

        optionGroups: [
            {
                id: "extras",
                name: "Extras",
                minSelect: 1,
                maxSelect: 1,

                options: [
                    {
                        id: "extra-egg",
                        name: "Extra Egg",
                        priceDelta: 100,
                        isAvailable: true
                    }
                ]
            }
        ]
    });

    createdMenuItemIds.push(menuItem._id);

    return {
        category,
        menuItem
    };
}

async function completeTakeawayOrder(orderId) {
    await updateOrderStatus({
        orderId,
        status: "accepted"
    });

    await updateOrderStatus({
        orderId,
        status: "preparing"
    });

    await updateOrderStatus({
        orderId,
        status: "ready_for_pickup"
    });

    return updateOrderStatus({
        orderId,
        status: "collected"
    });
}

describe("Orders Integration Tests", () => {

    beforeAll(async () => {
        const uri = process.env.MONGODB_TEST_URI;

        if (!uri) {
            throw new Error("MONGODB_TEST_URI is missing");
        }

        const databaseName = new URL(uri).pathname
            .replace(/^\/+/, "")
            .split("/")[0];

        if (databaseName !== "restaurant_ordering_test") {
            throw new Error(
                "Tests can only run against restaurant_ordering_test"
            );
        }

        if (process.env.MONGODB_URI) {
            const developmentDatabase = new URL(
                process.env.MONGODB_URI
            ).pathname
                .replace(/^\/+/, "")
                .split("/")[0];

            if (developmentDatabase === databaseName) {
                throw new Error(
                    "Test database must be different from development database"
                );
            }
        }

        process.env.ORDER_TRACKING_SECRET =
            "integration-test-secret-key-123456789";

        await mongoose.connect(uri);

        await Promise.all([
            Order.init(),
            Category.init(),
            MenuItem.init()
        ]);

        console.log("Connected to isolated orders test database");
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await Order.deleteMany({
                guestId: {
                    $in: createdGuestIds
                }
            });

            await MenuItem.deleteMany({
                _id: {
                    $in: createdMenuItemIds
                }
            });

            await Category.deleteMany({
                _id: {
                    $in: createdCategoryIds
                }
            });

            await mongoose.disconnect();
        }
    });

    test("creates a guest order with correct server-side pricing", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        const result = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId),
            `checkout-${randomUUID()}`
        );

        expect(result.order.status).toBe("pending");
        expect(result.order.paymentStatus).toBe("pending");
        expect(result.order.customerId).toBeNull();
        expect(result.order.guestId).toBe(guestId);

        expect(result.order.items[0].unitPrice).toBe(1000);

        expect(result.order.items[0].lineTotal).toBe(2000);

        expect(result.order.subtotal).toBe(2000);
        expect(result.order.deliveryFee).toBe(0);
        expect(result.order.totalAmount).toBe(2000);

        expect(result.trackingToken).toMatch(/^[a-f0-9]{64}$/);
    });

    test("rejects delivery orders without an address", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        await expect(
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId, {
                    orderType: "delivery"
                }),
                `checkout-${randomUUID()}`
            )
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("rejects delivery pins outside the delivery area", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        await expect(
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId, {
                    orderType: "delivery",
                    deliveryAddress: {
                        addressLine1: "12 Temple Road",
                        city: "Kandy",
                        district: "Kandy",
                        location: { lat: 7.2906, lng: 80.6337 }
                    }
                }),
                `checkout-${randomUUID()}`
            )
        ).rejects.toMatchObject({
            statusCode: 400,
            message: "We only deliver within 5 km of the restaurant"
        });
    });

    test("rejects unavailable menu items", async () => {
        const { menuItem } = await createTestMenuItem();

        await MenuItem.updateOne(
            { _id: menuItem._id },
            {
                $set: {
                    isAvailable: false
                }
            }
        );

        const guestId = createGuestId();

        await expect(
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId),
                `checkout-${randomUUID()}`
            )
        ).rejects.toMatchObject({
            statusCode: 409,
            message: expect.stringContaining(menuItem.name)
        });
    });

    test("stops when the total is not the one the guest saw", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();
        const key = `checkout-${randomUUID()}`;

        await expect(
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId, { expectedTotal: 1800 }),
                key
            )
        ).rejects.toMatchObject({
            statusCode: 409,
            message: expect.stringContaining("Rs. 2,000")
        });

        const { order } = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId, { expectedTotal: 2000 }),
            key
        );

        expect(order.totalAmount).toBe(2000);
    });

    test("rejects invalid customization options", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        await expect(
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId, {
                    items: [
                        {
                            menuItemId: menuItem.itemId,
                            optionIds: ["invalid-option"],
                            quantity: 1
                        }
                    ]
                }),
                `checkout-${randomUUID()}`
            )
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("prevents duplicate checkout submissions", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        const key = `checkout-${randomUUID()}`;

        const first = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId),
            key
        );

        const second = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId),
            key
        );

        expect(
            first.order._id.toString()
        ).toBe(
            second.order._id.toString()
        );

        expect(first.trackingToken).toBe(
            second.trackingToken
        );

        const count = await Order.countDocuments({
            guestId
        });

        expect(count).toBe(1);
    });

    test("handles simultaneous duplicate checkout requests", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        const key = `checkout-${randomUUID()}`;

        const results = await Promise.all([
            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId),
                key
            ),

            createOrder(
                guestId,
                createCheckoutInput(menuItem.itemId),
                key
            )
        ]);

        expect(
            results[0].order._id.toString()
        ).toBe(
            results[1].order._id.toString()
        );

        const count = await Order.countDocuments({
            guestId
        });

        expect(count).toBe(1);
    });

    test("tracks an order using its secure tracking token", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        const result = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId),
            `checkout-${randomUUID()}`
        );

        const tracking = await getOrderTracking(
            result.trackingToken
        );

        expect(tracking.orderNumber).toBe(
            result.order.orderNumber
        );

        expect(tracking.status).toBe("pending");
        expect(tracking.items).toHaveLength(1);

        expect(tracking.items[0].name).toBe(
            menuItem.name
        );

        expect(tracking.items[0].quantity).toBe(2);
        expect(tracking.totalAmount).toBe(2000);

        expect(tracking).not.toHaveProperty("customerPhone");
        expect(tracking).not.toHaveProperty("deliveryAddress");
    });

    test("shows the customer why an order was rejected", async () => {
        const { menuItem } = await createTestMenuItem();

        const result = await createOrder(
            createGuestId(),
            createCheckoutInput(menuItem.itemId),
            `checkout-${randomUUID()}`
        );

        const before = await getOrderTracking(result.trackingToken);

        expect(before.rejectionReason).toBeNull();

        await updateOrderStatus({
            orderId: result.order._id.toString(),
            status: "rejected",
            note: "We have run out of crab tonight."
        });

        const after = await getOrderTracking(result.trackingToken);

        expect(after.status).toBe("rejected");
        expect(after.rejectionReason).toBe("We have run out of crab tonight.");
    });

    test("rejects an invalid tracking token", async () => {
        await expect(
            getOrderTracking("invalid-token")
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("rejects invalid order status transitions", async () => {
        const { menuItem } = await createTestMenuItem();

        const guestId = createGuestId();

        const result = await createOrder(
            guestId,
            createCheckoutInput(menuItem.itemId),
            `checkout-${randomUUID()}`
        );

        await expect(
            updateOrderStatus({
                orderId: result.order._id.toString(),
                status: "delivered"
            })
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("calculates weekly best sellers and menu labels", async () => {
        const { menuItem } = await createTestMenuItem();

        const firstGuest = createGuestId();
        const secondGuest = createGuestId();

        const firstOrder = await createOrder(
            firstGuest,
            createCheckoutInput(menuItem.itemId, {
                items: [
                    {
                        menuItemId: menuItem.itemId,
                        optionIds: ["extra-egg"],
                        quantity: 2
                    }
                ]
            }),
            `checkout-${randomUUID()}`
        );

        const secondOrder = await createOrder(
            secondGuest,
            createCheckoutInput(menuItem.itemId, {
                items: [
                    {
                        menuItemId: menuItem.itemId,
                        optionIds: ["extra-egg"],
                        quantity: 3
                    }
                ]
            }),
            `checkout-${randomUUID()}`
        );

        await completeTakeawayOrder(
            firstOrder.order._id.toString()
        );

        await completeTakeawayOrder(
            secondOrder.order._id.toString()
        );

        const bestSellers = await getWeeklyBestSellers(
            new Date(),
            10
        );

        const bestSeller = bestSellers.bestSellers.find(
            item => item.menuItemId === menuItem.itemId
        );

        expect(bestSeller).toBeDefined();
        expect(bestSeller.quantitySold).toBe(5);
        expect(bestSeller.orderCount).toBe(2);

        const menu = await getMenu({
            period: "breakfast",
            now: new Date()
        });

        const menuItemResponse = menu.categories
            .flatMap(category => category.items)
            .find(item => item.id === menuItem.itemId);

        expect(menuItemResponse).toBeDefined();

        expect(menuItemResponse.isBestSellerThisWeek).toBe(true);

        expect(menuItemResponse.bestSellerRank).toBe(
            bestSeller.rank
        );
    });

    test("excludes cancelled and rejected orders from weekly best sellers", async () => {
        const { menuItem } = await createTestMenuItem();

        const completed = await createOrder(
            createGuestId(),
            createCheckoutInput(menuItem.itemId, {
                items: [{
                    menuItemId: menuItem.itemId,
                    optionIds: ["extra-egg"],
                    quantity: 2
                }]
            }),
            `checkout-${randomUUID()}`
        );

        const cancelled = await createOrder(
            createGuestId(),
            createCheckoutInput(menuItem.itemId, {
                items: [{
                    menuItemId: menuItem.itemId,
                    optionIds: ["extra-egg"],
                    quantity: 7
                }]
            }),
            `checkout-${randomUUID()}`
        );

        const rejected = await createOrder(
            createGuestId(),
            createCheckoutInput(menuItem.itemId, {
                items: [{
                    menuItemId: menuItem.itemId,
                    optionIds: ["extra-egg"],
                    quantity: 9
                }]
            }),
            `checkout-${randomUUID()}`
        );

        await completeTakeawayOrder(
            completed.order._id.toString()
        );

        await updateOrderStatus({
            orderId: cancelled.order._id.toString(),
            status: "cancelled",
            note: "Changed plans"
        });

        await updateOrderStatus({
            orderId: rejected.order._id.toString(),
            status: "rejected",
            note: "Test rejection"
        });

        const result = await getWeeklyBestSellers(
            new Date(),
            10
        );

        const item = result.bestSellers.find(
            entry => entry.menuItemId === menuItem.itemId
        );

        expect(item).toBeDefined();
        expect(item.quantitySold).toBe(2);
        expect(item.orderCount).toBe(1);
    });

    test("returns a guest's most ordered completed dishes", async () => {
        const { menuItem: popularItem } =
            await createTestMenuItem();

        const { menuItem: occasionalItem } =
            await createTestMenuItem();

        const guestId = createGuestId();

        const firstOrder = await createOrder(
            guestId,
            createCheckoutInput(popularItem.itemId, {
                items: [{
                    menuItemId: popularItem.itemId,
                    optionIds: ["extra-egg"],
                    quantity: 2
                }]
            }),
            `checkout-${randomUUID()}`
        );

        const secondOrder = await createOrder(
            guestId,
            createCheckoutInput(popularItem.itemId, {
                items: [{
                    menuItemId: popularItem.itemId,
                    optionIds: ["extra-egg"],
                    quantity: 3
                }]
            }),
            `checkout-${randomUUID()}`
        );

        const occasionalOrder = await createOrder(
            guestId,
            createCheckoutInput(occasionalItem.itemId),
            `checkout-${randomUUID()}`
        );

        await completeTakeawayOrder(
            firstOrder.order._id.toString()
        );

        await completeTakeawayOrder(
            secondOrder.order._id.toString()
        );

        await completeTakeawayOrder(
            occasionalOrder.order._id.toString()
        );

        const result = await getMostOrderedByGuest(guestId);

        expect(result.items).toHaveLength(1);

        expect(result.items[0].menuItemId).toBe(
            popularItem.itemId
        );

        expect(result.items[0].orderCount).toBe(2);

        expect(result.items[0].quantityOrdered).toBe(5);

        expect(result.items[0].isMostOrderedByYou).toBe(true);
    });

});

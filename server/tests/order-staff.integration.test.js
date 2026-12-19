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
            "dinner",
            "all_day"
        ])
    };
});

const { Order } = require("../dist/modules/orders/order.model");
const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");

const { createOrder } = require("../dist/modules/orders/order.service");
const { updateOrderStatus } = require("../dist/modules/orders/orderStatus.service");

const {
    getOrders,
    getOrderDetails,
    getCustomerOrders
} = require("../dist/modules/orders/orderManagement.service");

const {
    getDeliveries,
    pickUpOrder,
    markDelivered
} = require("../dist/modules/orders/orderDelivery.service");

jest.setTimeout(30000);

const createdGuestIds = [];
let category;
let menuItem;

function newRiderId() {
    return new mongoose.Types.ObjectId().toString();
}

async function placeOrder(orderType = "delivery", customerId = null) {
    const guestId = randomUUID();

    createdGuestIds.push(guestId);

    const { order } = await createOrder(
        guestId,
        {
            customerName: "Staff Test Customer",
            customerPhone: "+94771234567",
            items: [{ menuItemId: menuItem.itemId, quantity: 1 }],
            orderType,
            paymentMethod: "cash",
            ...(orderType === "delivery"
                ? {
                    deliveryAddress: {
                        addressLine1: "12 Lake Road",
                        city: "Colombo",
                        district: "Colombo",
                        location: { lat: 6.9184, lng: 79.8545 }
                    }
                }
                : {})
        },
        `checkout-${randomUUID()}`,
        customerId
    );

    return order;
}

async function placeReadyDelivery() {
    const order = await placeOrder("delivery");
    const orderId = order._id.toString();

    await updateOrderStatus({ orderId, status: "accepted" });
    await updateOrderStatus({ orderId, status: "preparing" });

    return orderId;
}

describe("Staff and Rider Order Tests", () => {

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

        process.env.ORDER_TRACKING_SECRET =
            "integration-test-secret-key-123456789";

        await mongoose.connect(uri);

        await Promise.all([
            Order.init(),
            Category.init(),
            MenuItem.init()
        ]);

        category = await Category.create({
            name: "Staff Test Category",
            slug: `staff-test-${randomUUID()}`
        });

        menuItem = await MenuItem.create({
            itemId: `staff-test-${randomUUID()}`,
            name: "Staff Test Chicken Kottu",
            categoryId: category._id,
            price: 1400,
            mealPeriod: "dinner"
        });
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await Order.deleteMany({
                guestId: {
                    $in: createdGuestIds
                }
            });

            await MenuItem.deleteMany({ _id: menuItem._id });
            await Category.deleteMany({ _id: category._id });

            await mongoose.disconnect();
        }
    });

    test("lists orders without private fields", async () => {
        const order = await placeOrder("takeaway");

        const orders = await getOrders({ status: "pending" });
        const found = orders.find(o => String(o._id) === String(order._id));

        expect(found).toBeDefined();
        expect(found.guestId).toBeUndefined();
        expect(found.idempotencyKey).toBeUndefined();
        expect(found.trackingTokenHash).toBeUndefined();
    });

    test("filters orders by type", async () => {
        await placeOrder("takeaway");

        const orders = await getOrders({ orderType: "takeaway" });

        expect(orders.every(o => o.orderType === "takeaway")).toBe(true);
    });

    test("rejects an unknown status filter", async () => {
        await expect(
            getOrders({ status: "lost" })
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("returns one order for staff", async () => {
        const order = await placeOrder("takeaway");

        const details = await getOrderDetails(order._id.toString());

        expect(details.orderNumber).toBe(order.orderNumber);
        expect(details.idempotencyKey).toBeUndefined();
    });

    test("shows a preparing delivery to riders as waiting", async () => {
        const orderId = await placeReadyDelivery();

        const { waiting } = await getDeliveries(newRiderId());

        expect(waiting.map(o => String(o._id))).toContain(orderId);
    });

    test("a rider picks up and delivers an order", async () => {
        const orderId = await placeReadyDelivery();
        const riderId = newRiderId();

        const pickedUp = await pickUpOrder(orderId, riderId);

        expect(pickedUp.status).toBe("out_for_delivery");
        expect(String(pickedUp.courierId)).toBe(riderId);

        const { mine } = await getDeliveries(riderId);

        expect(mine.map(o => String(o._id))).toContain(orderId);

        const delivered = await markDelivered(orderId, riderId);

        expect(delivered.status).toBe("delivered");
    });

    test("two riders cannot take the same order", async () => {
        const orderId = await placeReadyDelivery();

        const results = await Promise.allSettled([
            pickUpOrder(orderId, newRiderId()),
            pickUpOrder(orderId, newRiderId())
        ]);

        const picked = results.filter(r => r.status === "fulfilled");

        expect(picked).toHaveLength(1);
    });

    test("another rider cannot mark the order delivered", async () => {
        const orderId = await placeReadyDelivery();

        await pickUpOrder(orderId, newRiderId());

        await expect(
            markDelivered(orderId, newRiderId())
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("riders cannot pick up an order that is not ready", async () => {
        const order = await placeOrder("delivery");

        await expect(
            pickUpOrder(order._id.toString(), newRiderId())
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("a signed in customer sees only their own orders", async () => {
        const customerId = new mongoose.Types.ObjectId().toString();
        const otherCustomerId = new mongoose.Types.ObjectId().toString();

        const mine = await placeOrder("takeaway", customerId);
        await placeOrder("takeaway", otherCustomerId);
        await placeOrder("takeaway");

        const orders = await getCustomerOrders(customerId);

        expect(orders).toHaveLength(1);
        expect(String(orders[0]._id)).toBe(String(mine._id));
        expect(orders[0].guestId).toBeUndefined();
        expect(orders[0].trackingTokenHash).toBeUndefined();
    });

    test("a guest order is not linked to any customer", async () => {
        const order = await placeOrder("takeaway");

        expect(order.customerId).toBeNull();
    });

    test("rejects an invalid customer id", async () => {
        await expect(
            getCustomerOrders("not-an-id")
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

});

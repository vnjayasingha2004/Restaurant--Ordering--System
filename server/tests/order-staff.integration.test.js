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
    markDelivered,
    handBackOrder
} = require("../dist/modules/orders/orderDelivery.service");
const { cancelTrackedOrder, getOrderTracking } = require("../dist/modules/orders/orderTracking.service");
const { getSalesSummary } = require("../dist/modules/orders/orderSales.service");
const { User } = require("../dist/modules/users/user.model");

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
    await updateOrderStatus({ orderId, status: "ready_for_pickup" });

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

    test("shows a ready delivery to riders as waiting", async () => {
        const orderId = await placeReadyDelivery();

        const { waiting } = await getDeliveries(newRiderId());

        expect(waiting.map(o => String(o._id))).toContain(orderId);
    });

    test("riders wait until the kitchen says the order is ready", async () => {
        const order = await placeOrder("delivery");
        const orderId = order._id.toString();

        await updateOrderStatus({ orderId, status: "accepted" });
        await updateOrderStatus({ orderId, status: "preparing" });

        const { waiting } = await getDeliveries(newRiderId());

        expect(waiting.map(o => String(o._id))).not.toContain(orderId);

        await expect(
            pickUpOrder(orderId, newRiderId())
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("staff cannot send a delivery out without a rider", async () => {
        const orderId = await placeReadyDelivery();

        await expect(
            updateOrderStatus({ orderId, status: "out_for_delivery" })
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("the kitchen sees which rider has the order", async () => {
        const stamp = randomUUID().slice(0, 8);
        const rider = await User.create({
            firstName: "Nuwan",
            lastName: "Silva",
            phone: "0771234567",
            username: `rider_${stamp}`,
            email: `rider.${stamp}@staff-test.example`,
            passwordHash: "not-used",
            role: "courier",
            emailVerified: true
        });

        try {
            const orderId = await placeReadyDelivery();

            await pickUpOrder(orderId, rider._id.toString());

            const orders = await getOrders({
                status: "out_for_delivery",
                limit: 100
            });
            const found = orders.find(o => String(o._id) === orderId);

            expect(found.rider).toEqual({
                name: "Nuwan Silva",
                phone: "0771234567"
            });
        } finally {
            await User.deleteOne({ _id: rider._id });
        }
    });

    test("the sales summary counts finished orders only", async () => {
        const day = "2020-02-10";
        const lateEvening = new Date("2020-02-10T18:00:00.000Z");
        const nextMorning = new Date("2020-02-10T19:00:00.000Z");

        const delivered = await placeOrder("delivery");
        const collected = await placeOrder("takeaway");
        const nextDay = await placeOrder("takeaway");
        const open = await placeOrder("takeaway");

        await Order.updateOne(
            { _id: delivered._id },
            { status: "delivered", completedAt: lateEvening, paymentMethod: "card" }
        );
        await Order.updateOne(
            { _id: collected._id },
            { status: "collected", completedAt: lateEvening }
        );
        await Order.updateOne(
            { _id: nextDay._id },
            { status: "collected", completedAt: nextMorning }
        );
        await Order.updateOne(
            { _id: open._id },
            { status: "preparing" }
        );

        const total = delivered.totalAmount + collected.totalAmount;
        const summary = await getSalesSummary(day, day);

        expect(summary.orderCount).toBe(2);
        expect(summary.totalSales).toBe(total);
        expect(summary.averageOrder).toBe(Math.round(total / 2));
        expect(summary.byDay).toEqual([{ date: day, orders: 2, sales: total }]);
        expect(summary.byType.map(type => type.name).sort())
            .toEqual(["delivery", "takeaway"]);
        expect(summary.byPayment.map(method => method.name).sort())
            .toEqual(["card", "cash"]);
        expect(summary.topDishes[0]).toMatchObject({
            name: "Staff Test Chicken Kottu",
            quantity: 2
        });

        const twoDays = await getSalesSummary(day, "2020-02-11");

        expect(twoDays.byDay.map(item => item.orders)).toEqual([2, 1]);
    });

    test("the sales summary rejects bad dates", async () => {
        for (const [from, to] of [
            ["today", "2020-02-10"],
            ["2020-02-11", "2020-02-10"],
            ["2020-01-01", "2020-12-31"]
        ]) {
            await expect(
                getSalesSummary(from, to)
            ).rejects.toMatchObject({
                statusCode: 400
            });
        }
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
        expect(orders[0].idempotencyKey).toBeUndefined();

        const tracked = await getOrderTracking(orders[0].trackingToken);

        expect(tracked.orderNumber).toBe(mine.orderNumber);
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

    test("staff can give a delivery to another rider", async () => {
        const orderId = await placeReadyDelivery();
        const firstRider = newRiderId();
        const secondRider = newRiderId();

        await pickUpOrder(orderId, firstRider);
        await Order.updateOne(
            { _id: orderId },
            { riderLocation: { lat: 6.9, lng: 79.8, updatedAt: new Date() } }
        );
        await updateOrderStatus({ orderId, status: "ready_for_pickup" });

        const waiting = await Order.findById(orderId).lean();

        expect(waiting.courierId).toBeNull();
        expect(waiting.riderLocation).toBeNull();
        await expect(markDelivered(orderId, firstRider)).rejects.toMatchObject({ statusCode: 409 });

        const taken = await pickUpOrder(orderId, secondRider);

        expect(String(taken.courierId)).toBe(secondRider);
    });

    test("a rider can hand back only their own order", async () => {
        const orderId = await placeReadyDelivery();
        const riderId = newRiderId();

        await pickUpOrder(orderId, riderId);

        await expect(handBackOrder(orderId, newRiderId())).rejects.toMatchObject({ statusCode: 409 });

        const order = await handBackOrder(orderId, riderId);

        expect(order.status).toBe("ready_for_pickup");
    });

    test("a failed delivery can be cancelled with a reason", async () => {
        const orderId = await placeReadyDelivery();

        await pickUpOrder(orderId, newRiderId());

        await expect(
            updateOrderStatus({ orderId, status: "cancelled" })
        ).rejects.toMatchObject({ statusCode: 400 });

        const order = await updateOrderStatus({
            orderId,
            status: "cancelled",
            note: "Nobody was at the address."
        });

        expect(order.status).toBe("cancelled");
        expect(order.paymentStatus).toBe("pending");
        expect(order.rejectionReason).toBe("Nobody was at the address.");
        expect(order.guestId).toBeUndefined();
        expect(order.idempotencyKey).toBeUndefined();
    });

    test("an order is paid when it is handed over", async () => {
        const deliveryId = await placeReadyDelivery();
        const riderId = newRiderId();

        await pickUpOrder(deliveryId, riderId);
        await markDelivered(deliveryId, riderId);

        const takeaway = await placeOrder("takeaway");
        const takeawayId = takeaway._id.toString();

        for (const status of ["accepted", "preparing", "ready_for_collection", "collected"]) {
            await updateOrderStatus({ orderId: takeawayId, status });
        }

        for (const orderId of [deliveryId, takeawayId]) {
            const saved = await Order.findById(orderId).lean();

            expect(saved.paymentStatus).toBe("paid");
            expect(saved.paidAt).toBeInstanceOf(Date);
        }
    });

    test("a customer can cancel until the kitchen accepts", async () => {
        const place = async () => {
            const guestId = randomUUID();

            createdGuestIds.push(guestId);

            return createOrder(
                guestId,
                {
                    customerName: "Staff Test Customer",
                    customerPhone: "+94771234567",
                    items: [{ menuItemId: menuItem.itemId, quantity: 1 }],
                    orderType: "takeaway",
                    paymentMethod: "cash"
                },
                `checkout-${randomUUID()}`
            );
        };

        const early = await place();
        const cancelled = await cancelTrackedOrder(early.trackingToken);

        expect(cancelled.status).toBe("cancelled");

        const late = await place();

        await updateOrderStatus({ orderId: String(late.order._id), status: "accepted" });
        await expect(cancelTrackedOrder(late.trackingToken)).rejects.toMatchObject({ statusCode: 409 });
    });

    test("customers do not see rider or staff ids in their orders", async () => {
        const customerId = new mongoose.Types.ObjectId().toString();
        const order = await placeOrder("delivery", customerId);
        const orderId = order._id.toString();

        for (const status of ["accepted", "preparing", "ready_for_pickup"]) {
            await updateOrderStatus({ orderId, status, changedBy: newRiderId() });
        }
        await pickUpOrder(orderId, newRiderId());

        const [mine] = await getCustomerOrders(customerId);

        expect(mine.courierId).toBeUndefined();
        expect(mine.riderLocation).toBeUndefined();
        expect(mine.statusHistory.every(entry => entry.changedBy === undefined)).toBe(true);
    });
});

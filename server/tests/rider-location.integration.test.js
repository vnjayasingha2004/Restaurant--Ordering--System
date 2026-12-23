require("dotenv").config();

const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const { createServer } = require("node:http");
const { io: createClient } = require("socket.io-client");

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

const { initializeSocket } = require("../dist/sockets/socket");
const { Order } = require("../dist/modules/orders/order.model");
const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");
const { createOrder } = require("../dist/modules/orders/order.service");
const { updateOrderStatus } = require("../dist/modules/orders/orderStatus.service");
const { pickUpOrder, markDelivered } = require("../dist/modules/orders/orderDelivery.service");
const { updateRiderLocation } = require("../dist/modules/orders/orderLocation.service");
const { getOrderTracking } = require("../dist/modules/orders/orderTracking.service");

jest.setTimeout(30000);

const createdGuestIds = [];
const clients = [];
let httpServer;
let socketServer;
let serverUrl;
let category;
let menuItem;

const HOME = { lat: 6.9022, lng: 79.8612 };

function newRiderId() {
    return new mongoose.Types.ObjectId().toString();
}

function connect(auth = {}) {
    const client = createClient(serverUrl, {
        transports: ["websocket"],
        reconnection: false,
        auth,
        extraHeaders: {
            Origin: "http://localhost:5173"
        }
    });

    clients.push(client);

    return new Promise((resolve, reject) => {
        client.once("connect", () => resolve(client));
        client.once("connect_error", reject);
    });
}

function emitWithReply(client, event, ...args) {
    return new Promise((resolve) => {
        client.emit(event, ...args, resolve);
    });
}

async function placeDelivery() {
    const guestId = randomUUID();

    createdGuestIds.push(guestId);

    return createOrder(
        guestId,
        {
            customerName: "Location Test Customer",
            customerPhone: "+94771234567",
            items: [{ menuItemId: menuItem.itemId, quantity: 1 }],
            orderType: "delivery",
            paymentMethod: "cash",
            deliveryAddress: {
                addressLine1: "12 Lake Road",
                city: "Colombo",
                district: "Colombo",
                location: HOME
            }
        },
        `checkout-${randomUUID()}`
    );
}

async function placeOrderOnTheWay(riderId) {
    const { order, trackingToken } = await placeDelivery();
    const orderId = order._id.toString();

    await updateOrderStatus({ orderId, status: "accepted" });
    await updateOrderStatus({ orderId, status: "preparing" });
    await updateOrderStatus({ orderId, status: "ready_for_pickup" });
    await pickUpOrder(orderId, riderId);

    return { orderId, trackingToken, orderNumber: order.orderNumber };
}

describe("Rider Location Tests", () => {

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

        process.env.CLIENT_URL = "http://localhost:5173";
        process.env.ORDER_TRACKING_SECRET =
            "integration-test-secret-key-123456789";

        await mongoose.connect(uri);

        await Promise.all([
            Order.init(),
            Category.init(),
            MenuItem.init()
        ]);

        category = await Category.create({
            name: "Location Test Category",
            slug: `location-test-${randomUUID()}`
        });

        menuItem = await MenuItem.create({
            itemId: `location-test-${randomUUID()}`,
            name: "Location Test Chicken Kottu",
            categoryId: category._id,
            price: 1450,
            mealPeriod: "dinner"
        });

        httpServer = createServer();
        socketServer = initializeSocket(httpServer);

        socketServer.use((socket, next) => {
            const { role, userId } = socket.handshake.auth;

            if (role) {
                socket.data.role = role;
                socket.data.userId = userId;
            }

            next();
        });

        await new Promise((resolve) => {
            httpServer.listen(0, "127.0.0.1", resolve);
        });

        serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
    });

    afterEach(() => {
        while (clients.length > 0) {
            clients.pop().disconnect();
        }
    });

    afterAll(async () => {
        await new Promise((resolve) => {
            socketServer.close(resolve);
        });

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

    test("the customer's pin is saved with the address", async () => {
        const { order, trackingToken } = await placeDelivery();

        const saved = await Order.findById(order._id).lean();
        const tracking = await getOrderTracking(trackingToken);

        expect(saved.deliveryAddress.location).toMatchObject(HOME);
        expect(tracking).not.toHaveProperty("deliveryAddress");
        expect(tracking.riderLocation).toBeNull();
    });

    test("the rider on the order can share where they are", async () => {
        const riderId = newRiderId();
        const { orderId, trackingToken } = await placeOrderOnTheWay(riderId);

        await updateRiderLocation(orderId, riderId, 6.91, 79.86);

        const tracking = await getOrderTracking(trackingToken);

        expect(tracking.riderLocation).toMatchObject({ lat: 6.91, lng: 79.86 });
    });

    test("another rider cannot share a location for the order", async () => {
        const { orderId } = await placeOrderOnTheWay(newRiderId());

        await expect(
            updateRiderLocation(orderId, newRiderId(), 6.91, 79.86)
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("a location outside the map is refused", async () => {
        const riderId = newRiderId();
        const { orderId } = await placeOrderOnTheWay(riderId);

        await expect(
            updateRiderLocation(orderId, riderId, 120, 79.86)
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("the location is cleared once the order is delivered", async () => {
        const riderId = newRiderId();
        const { orderId, trackingToken } = await placeOrderOnTheWay(riderId);

        await updateRiderLocation(orderId, riderId, 6.91, 79.86);
        await markDelivered(orderId, riderId);

        const tracking = await getOrderTracking(trackingToken);

        expect(tracking.status).toBe("delivered");
        expect(tracking.riderLocation).toBeNull();
    });

    test("someone who is not a rider cannot send a location", async () => {
        const client = await connect();

        const reply = await emitWithReply(client, "rider:location", {
            orderId: new mongoose.Types.ObjectId().toString(),
            lat: 6.91,
            lng: 79.86
        });

        expect(reply.success).toBe(false);
        expect(reply.message).toBe("Permission denied");
    });

    test("the customer sees the rider move live", async () => {
        const riderId = newRiderId();
        const { orderId, trackingToken, orderNumber } = await placeOrderOnTheWay(riderId);

        const customer = await connect();
        await emitWithReply(customer, "order:watch", trackingToken);

        const rider = await connect({ role: "courier", userId: riderId });

        const update = new Promise((resolve) => {
            customer.once("order:rider-location", resolve);
        });

        const reply = await emitWithReply(rider, "rider:location", {
            orderId,
            lat: 6.905,
            lng: 79.862
        });

        expect(reply.success).toBe(true);

        const payload = await update;

        expect(payload.orderNumber).toBe(orderNumber);
        expect(payload.lat).toBe(6.905);
        expect(payload.lng).toBe(79.862);
    });

    test("a rider cannot flood the server with updates", async () => {
        const riderId = newRiderId();
        const { orderId } = await placeOrderOnTheWay(riderId);

        const rider = await connect({ role: "courier", userId: riderId });

        const first = await emitWithReply(rider, "rider:location", { orderId, lat: 6.9, lng: 79.86 });
        const second = await emitWithReply(rider, "rider:location", { orderId, lat: 6.9, lng: 79.86 });

        expect(first.success).toBe(true);
        expect(second.success).toBe(false);
    });

});

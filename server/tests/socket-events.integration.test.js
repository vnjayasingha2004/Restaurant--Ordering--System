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

jest.setTimeout(30000);

const createdGuestIds = [];
let httpServer;
let socketServer;
let serverUrl;
let client;
let category;
let menuItem;

function connectClient() {
    client = createClient(serverUrl, {
        transports: ["websocket"],
        reconnection: false,
        extraHeaders: {
            Origin: "http://localhost:5173"
        }
    });

    return new Promise((resolve, reject) => {
        client.once("connect", resolve);
        client.once("connect_error", reject);
    });
}

function emitWithReply(event, ...args) {
    return new Promise((resolve) => {
        client.emit(event, ...args, resolve);
    });
}

async function placeOrder() {
    const guestId = randomUUID();

    createdGuestIds.push(guestId);

    return createOrder(
        guestId,
        {
            customerName: "Socket Test Customer",
            customerPhone: "+94771234567",
            items: [{ menuItemId: menuItem.itemId, quantity: 1 }],
            orderType: "takeaway",
            paymentMethod: "cash"
        },
        `checkout-${randomUUID()}`
    );
}

describe("Socket Event Tests", () => {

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
            name: "Socket Test Category",
            slug: `socket-test-${randomUUID()}`
        });

        menuItem = await MenuItem.create({
            itemId: `socket-test-${randomUUID()}`,
            name: "Socket Test Cheese Kottu",
            categoryId: category._id,
            price: 1600,
            mealPeriod: "dinner"
        });

        httpServer = createServer();
        socketServer = initializeSocket(httpServer);

        await new Promise((resolve) => {
            httpServer.listen(0, "127.0.0.1", resolve);
        });

        serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
    });

    afterEach(() => {
        if (client) {
            client.disconnect();
            client = null;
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

    test("a customer can watch their order with its tracking token", async () => {
        const { order, trackingToken } = await placeOrder();

        await connectClient();

        const reply = await emitWithReply("order:watch", trackingToken);

        expect(reply.success).toBe(true);
        expect(reply.orderNumber).toBe(order.orderNumber);
    });

    test("a wrong tracking token is refused", async () => {
        await connectClient();

        const reply = await emitWithReply("order:watch", "a".repeat(64));

        expect(reply.success).toBe(false);
    });

    test("the customer gets live status updates", async () => {
        const { order, trackingToken } = await placeOrder();

        await connectClient();
        await emitWithReply("order:watch", trackingToken);

        const update = new Promise((resolve) => {
            client.once("order:status-updated", resolve);
        });

        await updateOrderStatus({
            orderId: order._id.toString(),
            status: "accepted"
        });

        const payload = await update;

        expect(payload.orderNumber).toBe(order.orderNumber);
        expect(payload.status).toBe("accepted");
    });

    test("only signed in staff can join the staff room", async () => {
        await connectClient();

        const reply = await emitWithReply("staff:join");

        expect(reply.success).toBe(false);
    });

    test("only signed in riders can join the rider room", async () => {
        await connectClient();

        const reply = await emitWithReply("rider:join");

        expect(reply.success).toBe(false);
    });

});

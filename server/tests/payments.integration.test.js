require("dotenv").config();

const mongoose = require("mongoose");
const request = require("supertest");
const { createHash, randomUUID } = require("node:crypto");

jest.mock("../dist/modules/menu/mealSchedule", () => ({
    ...jest.requireActual("../dist/modules/menu/mealSchedule"),
    getOrderableMenuPeriods: jest.fn(() => ["dinner", "all_day"])
}));

jest.mock("../dist/sockets/socket", () => ({
    notifyOrderCreated: jest.fn(),
    notifyOrderStatusUpdated: jest.fn(),
    disconnectUser: jest.fn()
}));

process.env.PAYHERE_MERCHANT_ID = "1200001";
process.env.PAYHERE_MERCHANT_SECRET = "only-for-the-tests";
process.env.PAYHERE_CALLBACK_URL = "https://lakeside.example";
process.env.PAYHERE_MODE = "sandbox";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.ORDER_TRACKING_SECRET = "integration-test-secret-key-123456789";

const app = require("../dist/app").default;
const { Order } = require("../dist/modules/orders/order.model");
const { Category } = require("../dist/modules/categories/category.model");
const { MenuItem } = require("../dist/modules/menu/menu.model");
const { notifyOrderCreated } = require("../dist/sockets/socket");
const { getOrders } = require("../dist/modules/orders/orderManagement.service");
const { updateOrderStatus } = require("../dist/modules/orders/orderStatus.service");
const { cancelUnpaidOrders, markRefunded } = require("../dist/modules/payments/payment.service");

jest.setTimeout(30000);

app.set("trust proxy", 1);

const guestId = randomUUID();
let visitors = 0;
let category;
let menuItem;

const md5 = text => createHash("md5").update(text).digest("hex").toUpperCase();

function signedNotice(order, changes = {}) {
    const notice = {
        merchant_id: "1200001",
        order_id: order.orderNumber,
        payment_id: "320025000001",
        payhere_amount: "1400.00",
        payhere_currency: "LKR",
        status_code: "2",
        method: "VISA",
        ...changes
    };

    return {
        ...notice,
        md5sig: md5(
            notice.merchant_id + notice.order_id + notice.payhere_amount +
            notice.payhere_currency + notice.status_code + md5("only-for-the-tests")
        )
    };
}

const sendNotice = notice =>
    request(app).post("/api/payments/payhere/notify").type("form").send(notice);

async function placeOnlineOrder(changes = {}) {
    const response = await request(app)
        .post("/api/orders")
        .set("X-Forwarded-For", `10.0.0.${++visitors}`)
        .set("X-Guest-Id", guestId)
        .set("Idempotency-Key", `checkout-${randomUUID()}`)
        .send({
            customerName: "Amaya Perera",
            customerPhone: "077 123 4567",
            customerEmail: "amaya@example.test",
            orderType: "takeaway",
            paymentMethod: "online",
            items: [{ menuItemId: menuItem.itemId, quantity: 1 }],
            ...changes
        });

    return { response, ...response.body.data };
}

const start = token =>
    request(app).post("/api/payments/start").set("X-Order-Tracking-Token", token);

const read = order => Order.findOne({ orderNumber: order.orderNumber }).lean();

const kitchenSees = async order =>
    (await getOrders({ limit: 100 })).some(item => item.orderNumber === order.orderNumber);

describe("Online Payment Tests", () => {

    beforeAll(async () => {
        const uri = process.env.MONGODB_TEST_URI;

        if (!uri || new URL(uri).pathname !== "/restaurant_ordering_test") {
            throw new Error("Tests can only run against restaurant_ordering_test");
        }

        await mongoose.connect(uri);
        await Promise.all([Order.init(), Category.init(), MenuItem.init()]);

        category = await Category.create({
            name: "Payment Test Category",
            slug: `payment-test-${randomUUID()}`
        });

        menuItem = await MenuItem.create({
            itemId: `payment-test-${randomUUID()}`,
            name: "Payment Test Kottu",
            categoryId: category._id,
            price: 1400,
            mealPeriod: "dinner"
        });
    });

    beforeEach(async () => {
        notifyOrderCreated.mockClear();
        await Order.deleteMany({ guestId });
    });

    afterAll(async () => {
        await Order.deleteMany({ guestId });
        await MenuItem.deleteMany({ _id: menuItem._id });
        await Category.deleteMany({ _id: category._id });
        await mongoose.disconnect();
    });

    test("an unpaid order waits and the kitchen does not see it", async () => {
        const { response, order } = await placeOnlineOrder();

        expect(response.status).toBe(201);
        expect(order.status).toBe("awaiting_payment");
        expect(notifyOrderCreated).not.toHaveBeenCalled();
        expect(await kitchenSees(order)).toBe(false);
    });

    test("paying online needs an email address", async () => {
        const { response } = await placeOnlineOrder({ customerEmail: undefined });

        expect(response.status).toBe(400);
    });

    test("the payment page gets the server's own amount and a correct hash", async () => {
        const { order, trackingToken } = await placeOnlineOrder();
        const response = await start(trackingToken);
        const { url, fields } = response.body.data;

        expect(response.status).toBe(200);
        expect(url).toBe("https://sandbox.payhere.lk/pay/checkout");
        expect(fields.amount).toBe("1400.00");
        expect(fields.notify_url).toBe("https://lakeside.example/api/payments/payhere/notify");
        expect(fields.hash).toBe(
            md5(`1200001${order.orderNumber}1400.00LKR${md5("only-for-the-tests")}`)
        );
        expect(JSON.stringify(response.body)).not.toContain("only-for-the-tests");
    });

    test("a genuine message marks it paid and sends it to the kitchen once", async () => {
        const { order } = await placeOnlineOrder();
        const notice = signedNotice(order);

        const answers = await Promise.all([sendNotice(notice), sendNotice(notice)]);
        const saved = await read(order);

        expect(answers.map(answer => answer.status)).toEqual([200, 200]);
        expect(saved.status).toBe("pending");
        expect(saved.paymentStatus).toBe("paid");
        expect(saved.paymentId).toBe("320025000001");
        expect(notifyOrderCreated).toHaveBeenCalledTimes(1);
        expect(await kitchenSees(order)).toBe(true);
    });

    test("a forged or changed message is refused", async () => {
        const { order } = await placeOnlineOrder();

        const forged = { ...signedNotice(order), md5sig: "0".repeat(32) };
        const changed = { ...signedNotice(order, { status_code: "-2" }), status_code: "2" };

        expect((await sendNotice(forged)).status).toBe(400);
        expect((await sendNotice(changed)).status).toBe(400);
        expect((await read(order)).status).toBe("awaiting_payment");
    });

    test("the wrong amount or currency is refused", async () => {
        const { order } = await placeOnlineOrder();

        expect((await sendNotice(signedNotice(order, { payhere_amount: "14.00" }))).status).toBe(400);
        expect((await sendNotice(signedNotice(order, { payhere_currency: "USD" }))).status).toBe(400);
        expect((await read(order)).paidAt).toBeNull();
    });

    test("a failed payment can be tried again", async () => {
        const { order, trackingToken } = await placeOnlineOrder();

        await sendNotice(signedNotice(order, { status_code: "-2" }));
        expect((await read(order)).paymentStatus).toBe("failed");

        expect((await start(trackingToken)).status).toBe(200);
        await sendNotice(signedNotice(order));
        expect((await read(order)).status).toBe("pending");
    });

    test("a paid order cannot be paid again", async () => {
        const { order, trackingToken } = await placeOnlineOrder();

        await sendNotice(signedNotice(order));

        expect((await start(trackingToken)).status).toBe(409);
    });

    test("an order that is not paid in time is cancelled", async () => {
        const { order, trackingToken } = await placeOnlineOrder();

        await cancelUnpaidOrders();
        expect((await read(order)).status).toBe("awaiting_payment");

        await cancelUnpaidOrders(new Date(Date.now() + 21 * 60 * 1000));
        expect((await read(order)).status).toBe("cancelled");
        expect((await start(trackingToken)).status).toBe(409);
        expect(await kitchenSees(order)).toBe(false);
    });

    test("money that arrives after cancelling shows up as a refund", async () => {
        const { order } = await placeOnlineOrder();

        await cancelUnpaidOrders(new Date(Date.now() + 21 * 60 * 1000));
        await sendNotice(signedNotice(order));

        const [refund] = await getOrders({ needsRefund: true });

        expect(refund.orderNumber).toBe(order.orderNumber);
        expect(refund.status).toBe("cancelled");
        expect(notifyOrderCreated).not.toHaveBeenCalled();
    });

    test("a paid order the kitchen rejects can be marked as refunded once", async () => {
        const { order } = await placeOnlineOrder();

        await sendNotice(signedNotice(order));

        const { _id } = await read(order);
        const orderId = String(_id);

        await expect(markRefunded(orderId)).rejects.toMatchObject({ statusCode: 409 });
        await updateOrderStatus({ orderId, status: "rejected", note: "Sold out" });
        await markRefunded(orderId);

        expect((await read(order)).paymentStatus).toBe("refunded");
        await expect(markRefunded(orderId)).rejects.toMatchObject({ statusCode: 409 });
    });

    test("a second payment for the same order shows up as a refund", async () => {
        const { order } = await placeOnlineOrder();
        const second = signedNotice(order, { payment_id: "320025000002" });

        await sendNotice(signedNotice(order));
        await Promise.all([sendNotice(second), sendNotice(second)]);

        const saved = await read(order);
        const [refund] = await getOrders({ needsRefund: true });

        expect(saved.status).toBe("pending");
        expect(saved.paymentId).toBe("320025000001");
        expect(saved.extraPayments).toHaveLength(1);
        expect(refund.orderNumber).toBe(order.orderNumber);
        expect(notifyOrderCreated).toHaveBeenCalledTimes(1);

        await markRefunded(String(saved._id));

        const settled = await read(order);

        expect(settled.paymentStatus).toBe("paid");
        expect(settled.extraPayments[0].refundedAt).not.toBeNull();
        await expect(markRefunded(String(saved._id))).rejects.toMatchObject({ statusCode: 409 });
    });

    test("handing over keeps the time of the online payment", async () => {
        const { order } = await placeOnlineOrder();

        await sendNotice(signedNotice(order));

        const paid = await read(order);
        const orderId = String(paid._id);

        for (const status of ["accepted", "preparing", "ready_for_collection", "collected"]) {
            await updateOrderStatus({ orderId, status });
        }

        const finished = await read(order);

        expect(finished.paymentStatus).toBe("paid");
        expect(finished.paidAt).toEqual(paid.paidAt);
    });

    test("without PayHere settings only cash and card are offered", async () => {
        const saved = process.env.PAYHERE_MERCHANT_SECRET;
        process.env.PAYHERE_MERCHANT_SECRET = "";

        const charges = await request(app).get("/api/orders/charges");
        const { response } = await placeOnlineOrder();

        process.env.PAYHERE_MERCHANT_SECRET = saved;

        expect(charges.body.data.onlinePayment).toBe(false);
        expect(response.status).toBe(409);
    });

    test("only an admin can mark a refund", async () => {
        const response = await request(app).patch(`/api/orders/${new mongoose.Types.ObjectId()}/refunded`);

        expect(response.status).toBe(401);
    });
});

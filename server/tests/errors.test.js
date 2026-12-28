const express = require("express");
const { join } = require("node:path");
const request = require("supertest");

const { errorHandler } = require("../dist/middleware/errorHandler");
const { getClientUrl } = require("../dist/utils/clientUrl");
const { createOrderSchema } = require("../dist/modules/orders/order.validation");

test("a missing file answers 404, not 500", async () => {
    const app = express();

    app.use("/assets", express.static(join(__dirname, "no-such-folder"), { fallthrough: false }));
    app.use(errorHandler);

    const response = await request(app).get("/assets/old-page.js");

    expect(response.status).toBe(404);
});

test("a slash at the end of CLIENT_URL does not matter", () => {
    const saved = process.env.CLIENT_URL;

    process.env.CLIENT_URL = "https://lakeside.example/";
    expect(getClientUrl()).toBe("https://lakeside.example");

    if (saved === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = saved;
});

test("guests can only order delivery or takeaway", () => {
    const order = {
        customerName: "Amaya Perera",
        customerPhone: "077 123 4567",
        paymentMethod: "cash",
        items: [{ menuItemId: "egg-hoppers", quantity: 1 }]
    };

    expect(createOrderSchema.safeParse({ ...order, orderType: "takeaway" }).success).toBe(true);
    expect(createOrderSchema.safeParse({ ...order, orderType: "dine_in" }).success).toBe(false);
});

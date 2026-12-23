const express = require("express");
const request = require("supertest");

const { rateLimit } = require("../dist/middleware/rateLimit");

function makeApp(proxies) {
    const app = express();

    app.set("trust proxy", proxies);
    app.use(rateLimit(2, 1));
    app.get("/", (req, res) => res.json({ ok: true }));

    return app;
}

const visit = (app, address) => request(app).get("/").set("X-Forwarded-For", address);

test("blocks a visitor after the limit", async () => {
    const app = makeApp(1);

    await visit(app, "203.0.113.1").expect(200);
    await visit(app, "203.0.113.1").expect(200);

    const blocked = await visit(app, "203.0.113.1");

    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
});

test("visitors behind a trusted proxy have separate limits", async () => {
    const app = makeApp(1);

    await visit(app, "203.0.113.1").expect(200);
    await visit(app, "203.0.113.1").expect(200);
    await visit(app, "203.0.113.2").expect(200);
});

test("a made-up address is ignored when there is no proxy", async () => {
    const app = makeApp(0);

    await visit(app, "203.0.113.1").expect(200);
    await visit(app, "203.0.113.2").expect(200);
    await visit(app, "203.0.113.3").expect(429);
});

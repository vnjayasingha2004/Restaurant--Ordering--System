const request = require("supertest");
const app = require("../dist/app").default;

describe("Restaurant Ordering API", () => {
    test("Returns 404 for an unknown route", async () => {
        const response = await request(app).get("/api/unknown");

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("Route not found");
    });
});
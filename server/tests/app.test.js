
const request = require("supertest");
const app = require("../dist/app").default;

describe("Restaurant Ordering API", () => {

    test("Returns 404 for an unknown route", async () => {
        const response = await request(app).get("/api/unknown");

        expect(response.status).toBe(404);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("Route not found");
    });

    test("Rejects invalid availability searches", async () => {
        const response = await request(app)
            .get("/api/reservations/availability");

        expect(response.status).toBe(400);
    });

    test.each([
        ["POST", "/api/reservations"],
        ["GET", "/api/reservations/my"],
        ["GET", "/api/reservations"],
        ["GET", "/api/reservations/65f123456789012345678901"],
        ["PATCH", "/api/reservations/65f123456789012345678901/cancel"],
        ["PATCH", "/api/reservations/65f123456789012345678901/check-in"],
        ["PATCH", "/api/reservations/65f123456789012345678901/complete"],
        ["PATCH", "/api/tables/65f123456789012345678901/finish-cleaning"],
        ["GET", "/api/menu/items"],
        ["POST", "/api/menu/items"],
        ["PATCH", "/api/menu/items/egg-hoppers"],
        ["PATCH", "/api/menu/items/egg-hoppers/availability"],
        ["DELETE", "/api/menu/items/egg-hoppers"],
        ["GET", "/api/categories/all"],
        ["POST", "/api/categories"],
        ["PATCH", "/api/categories/65f123456789012345678901"],
        ["DELETE", "/api/categories/65f123456789012345678901"],
        ["GET", "/api/orders"],
        ["GET", "/api/orders/65f123456789012345678901"],
        ["PATCH", "/api/orders/65f123456789012345678901/status"],
        ["GET", "/api/orders/mine"],
        ["GET", "/api/orders/deliveries"],
        ["PATCH", "/api/orders/65f123456789012345678901/pick-up"],
        ["PATCH", "/api/orders/65f123456789012345678901/deliver"],
        ["GET", "/api/tables"],
        ["POST", "/api/tables"],
        ["PATCH", "/api/tables/65f123456789012345678901"],
        ["PATCH", "/api/tables/65f123456789012345678901/maintenance"],
        ["DELETE", "/api/tables/65f123456789012345678901"]
    ])(
        "%s %s rejects unauthenticated requests",
        async (method, endpoint) => {
            const response = await request(app)[
                method.toLowerCase()
            ](endpoint);

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        }
    );

});

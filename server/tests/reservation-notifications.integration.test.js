
require("dotenv").config();

const mongoose = require("mongoose");
const { createServer } = require("node:http");
const { io: createClient } = require("socket.io-client");

const {
    Reservation
} = require("../dist/modules/reservations/reservation.model");

const {
    DiningTable
} = require("../dist/modules/tables/table.model");

const {
    createReservation,
    cancelReservation,
    checkInReservation,
    completeReservation
} = require("../dist/modules/reservations/reservation.service");

const {
    initializeSocket
} = require("../dist/sockets/socket");

jest.setTimeout(30000);

describe("Reservation notification integration", () => {
    let httpServer;
    let socketServer;
    let client;
    let serverUrl;

    beforeAll(async () => {
        const uri = process.env.MONGODB_TEST_URI;

        if (!uri) {
            throw new Error("MONGODB_TEST_URI is missing");
        }

        const databaseName = new URL(uri).pathname
            .replace(/^\/+/, "")
            .split("/")[0];

        if (
            databaseName !== "restaurant_ordering_test" ||
            uri === process.env.MONGODB_URI
        ) {
            throw new Error("Unsafe test database configuration");
        }

        await mongoose.connect(uri);

        await Promise.all([
            Reservation.init(),
            DiningTable.init()
        ]);

        await Promise.all([
            Reservation.deleteMany({}),
            DiningTable.deleteMany({})
        ]);

        process.env.CLIENT_URL = "http://localhost:5173";

        httpServer = createServer();
        socketServer = initializeSocket(httpServer);

        await new Promise((resolve) => {
            httpServer.listen(0, "127.0.0.1", resolve);
        });

        serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
    });

    beforeEach(async () => {
        client = createClient(serverUrl, {
            transports: ["websocket"],
            reconnection: false,
            extraHeaders: {
                Origin: "http://localhost:5173"
            }
        });

        await new Promise((resolve, reject) => {
            client.once("connect", resolve);
            client.once("connect_error", reject);
        });

        const serverSocket =
            socketServer.sockets.sockets.get(client.id);

        if (!serverSocket) {
            throw new Error("Server socket not found");
        }

        // Server-side staff room membership for testing only.
        await serverSocket.join("staff");
    });

    afterEach(() => {
        if (client) {
            client.disconnect();
            client = null;
        }
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await Promise.all([
                Reservation.deleteMany({}),
                DiningTable.deleteMany({})
            ]);

            await mongoose.disconnect();
        }

        if (socketServer) {
            await new Promise((resolve) => {
                socketServer.close(resolve);
            });
        }
    });

    async function createTestTable() {
        return DiningTable.create({
            tableNumber: `NOTIFY-${new mongoose.Types.ObjectId()}`,
            capacity: 4,
            isActive: true,
            operationalStatus: "available",
            bookingLocks: []
        });
    }

    function dinnerTime() {
        const day = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(day);

        return new Date(`${date}T19:00:00+05:30`);
    }

    function createBookingInput(tableId, startTime) {
        return {
            tableId: tableId.toString(),
            startTime: startTime.toISOString(),
            durationMinutes: 120,
            guestCount: 2
        };
    }

    test("notifies staff when a customer creates a reservation", async () => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();

        const startTime = dinnerTime();

        const notification = new Promise((resolve) => {
            client.once("reservation:created", resolve);
        });

        const reservation = await createReservation(
            customerId,
            createBookingInput(table._id, startTime)
        );

        const received = await notification;

        expect(received.reservationId).toBe(
            reservation._id.toString()
        );

        expect(received.status).toBe("confirmed");
        expect(received.guestCount).toBe(2);
    });

    test("notifies staff when a customer cancels a reservation", async () => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();

        const startTime = dinnerTime();

        const reservation = await createReservation(
            customerId,
            createBookingInput(table._id, startTime)
        );

        const notification = new Promise((resolve) => {
            client.once("reservation:cancelled", resolve);
        });

        await cancelReservation(
            reservation._id.toString(),
            customerId
        );

        const received = await notification;

        expect(received.reservationId).toBe(
            reservation._id.toString()
        );
    });

    test("notifies staff when a reservation is checked in and completed", async () => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();

        const reservation = await createReservation(
            customerId,
            createBookingInput(table._id, dinnerTime())
        );

        await Reservation.updateOne(
            { _id: reservation._id },
            { $set: { startTime: new Date(Date.now() + 10 * 60 * 1000) } }
        );

        const seatedNotification = new Promise((resolve) => {
            client.once("reservation:status-updated", resolve);
        });

        await checkInReservation(reservation._id.toString());

        const seated = await seatedNotification;

        expect(seated).toEqual({
            reservationId: reservation._id.toString(),
            status: "seated"
        });

        const completedNotification = new Promise((resolve) => {
            client.once("reservation:status-updated", resolve);
        });

        await completeReservation(reservation._id.toString());

        const completed = await completedNotification;

        expect(completed).toEqual({
            reservationId: reservation._id.toString(),
            status: "completed"
        });
    });
});

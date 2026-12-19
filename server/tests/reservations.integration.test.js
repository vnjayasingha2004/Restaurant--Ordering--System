
require("dotenv").config();

const mongoose = require("mongoose");

const {
    Reservation
} = require("../dist/modules/reservations/reservation.model");

const {
    DiningTable
} = require("../dist/modules/tables/table.model");

const {
    createReservation,
    getAvailableTables,
    cancelReservation
} = require("../dist/modules/reservations/reservation.service");

const {
    checkInReservation,
    completeReservation,
    finishTableCleaning
} = require("../dist/modules/reservations/reservation.service");


jest.setTimeout(30000);

function getFutureTime(daysAhead = 2, clock = "19:00") {
    const day = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(day);

    return new Date(`${date}T${clock}:00+05:30`);
}

async function bookStartingIn(table, customerId, minutes) {
    const reservation = await createReservation(
        customerId,
        createBookingInput(table._id, getFutureTime(), 120)
    );

    const startTime = new Date(Date.now() + minutes * 60 * 1000);

    await Reservation.updateOne(
        { _id: reservation._id },
        { $set: { startTime } }
    );

    return reservation;
}

async function createTestTable(capacity = 4) {
    return DiningTable.create({
        tableNumber: `TEST-${new mongoose.Types.ObjectId()}`,
        capacity,
        isActive: true,
        operationalStatus: "available",
        bookingLocks: []
    });
}

function createBookingInput(tableId, startTime, durationMinutes = 120, guestCount = 2) {
    return {
        tableId: tableId.toString(),
        startTime: startTime.toISOString(),
        durationMinutes,
        guestCount
    };
}

describe("Reservation Integration Tests", () => {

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

        if (uri === process.env.MONGODB_URI) {
            throw new Error(
                "Test database must be different from development database"
            );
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

        console.log("Connected to isolated test database");
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await Promise.all([
                Reservation.deleteMany({}),
                DiningTable.deleteMany({})
            ]);

            await mongoose.disconnect();
        }
    });

    test("creates a reservation successfully", async () => {
        const table = await createTestTable();
        const customerId = new mongoose.Types.ObjectId().toString();
        const startTime = getFutureTime();

        const reservation = await createReservation(
            customerId,
            createBookingInput(table._id, startTime, 120)
        );

        expect(reservation.status).toBe("confirmed");

        expect(
            reservation.endTime.getTime() -
            reservation.startTime.getTime()
        ).toBe(120 * 60 * 1000);

        const savedTable = await DiningTable.findById(table._id);

        expect(savedTable.bookingLocks).toHaveLength(1);
    });

    test("rejects overlapping reservations", async () => {
        const table = await createTestTable();

        const customerA = new mongoose.Types.ObjectId().toString();
        const customerB = new mongoose.Types.ObjectId().toString();

        const startTime = getFutureTime();

        await createReservation(
            customerA,
            createBookingInput(table._id, startTime, 120)
        );

        const overlappingTime = new Date(
            startTime.getTime() + 60 * 60 * 1000
        );

        await expect(
            createReservation(
                customerB,
                createBookingInput(table._id, overlappingTime, 120)
            )
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("allows another booking after the cleaning buffer", async () => {
        const table = await createTestTable();

        const customerA = new mongoose.Types.ObjectId().toString();
        const customerB = new mongoose.Types.ObjectId().toString();

        const startTime = getFutureTime();

        await createReservation(
            customerA,
            createBookingInput(table._id, startTime, 120)
        );

        const nextStartTime = new Date(
            startTime.getTime() + 150 * 60 * 1000
        );

        const reservation = await createReservation(
            customerB,
            createBookingInput(table._id, nextStartTime, 60)
        );

        expect(reservation.status).toBe("confirmed");
    });

    test.each([
        ["between lunch and dinner", getFutureTime(2, "16:00")],
        ["off the half hour", getFutureTime(2, "19:10")],
        ["at lunch time", getFutureTime(2, "12:30")],
        ["after the last seating", getFutureTime(2, "23:00")],
        ["more than 60 days ahead", getFutureTime(70)]
    ])("rejects a booking %s", async (label, startTime) => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();

        await expect(
            createReservation(
                customerId,
                createBookingInput(table._id, startTime, 60)
            )
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test.each([60, 90, 120, 180, 240])(
        "supports a reservation duration of %i minutes",
        async (durationMinutes) => {
            const table = await createTestTable();

            const customerId = new mongoose.Types.ObjectId().toString();
            const startTime = getFutureTime();

            const reservation = await createReservation(
                customerId,
                createBookingInput(
                    table._id,
                    startTime,
                    durationMinutes
                )
            );

            expect(
                reservation.endTime.getTime() -
                reservation.startTime.getTime()
            ).toBe(durationMinutes * 60 * 1000);
        }
    );

    test("rejects bookings exceeding table capacity", async () => {
        const table = await createTestTable(2);

        const customerId = new mongoose.Types.ObjectId().toString();

        await expect(
            createReservation(
                customerId,
                createBookingInput(
                    table._id,
                    getFutureTime(),
                    120,
                    4
                )
            )
        ).rejects.toMatchObject({
            statusCode: 400
        });
    });

    test("releases table booking lock after cancellation", async () => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();
        const startTime = getFutureTime();

        const reservation = await createReservation(
            customerId,
            createBookingInput(table._id, startTime, 120)
        );

        await cancelReservation(
            reservation._id.toString(),
            customerId
        );

        const updatedTable = await DiningTable.findById(table._id);

        const updatedReservation = await Reservation.findById(
            reservation._id
        );

        expect(updatedReservation.status).toBe("cancelled");
        expect(updatedTable.bookingLocks).toHaveLength(0);
    });

    test("allows another customer to book after cancellation", async () => {
        const table = await createTestTable();

        const customerA = new mongoose.Types.ObjectId().toString();
        const customerB = new mongoose.Types.ObjectId().toString();

        const startTime = getFutureTime();

        const firstReservation = await createReservation(
            customerA,
            createBookingInput(table._id, startTime, 120)
        );

        await cancelReservation(
            firstReservation._id.toString(),
            customerA
        );

        const secondReservation = await createReservation(
            customerB,
            createBookingInput(table._id, startTime, 120)
        );

        expect(secondReservation.status).toBe("confirmed");
    });

    test("prevents simultaneous overlapping bookings", async () => {
        const table = await createTestTable();

        const customerA = new mongoose.Types.ObjectId().toString();
        const customerB = new mongoose.Types.ObjectId().toString();

        const startTime = getFutureTime();

        const results = await Promise.allSettled([
            createReservation(
                customerA,
                createBookingInput(table._id, startTime, 120)
            ),
            createReservation(
                customerB,
                createBookingInput(table._id, startTime, 120)
            )
        ]);

        const successful = results.filter(
            result => result.status === "fulfilled"
        );

        const failed = results.filter(
            result => result.status === "rejected"
        );

        expect(successful).toHaveLength(1);
        expect(failed).toHaveLength(1);

        expect(failed[0].reason.statusCode).toBe(409);

        const savedReservations = await Reservation.find({
            tableId: table._id
        });

        expect(savedReservations).toHaveLength(1);
    });

    test("availability search excludes already reserved tables", async () => {
        const table = await createTestTable();

        const customerId = new mongoose.Types.ObjectId().toString();
        const startTime = getFutureTime();

        await createReservation(
            customerId,
            createBookingInput(table._id, startTime, 120)
        );

        const availableTables = await getAvailableTables({
            startTime: startTime.toISOString(),
            durationMinutes: 120,
            guestCount: 2
        });

        const foundTable = availableTables.some(
            item => item._id.toString() === table._id.toString()
        );

        expect(foundTable).toBe(false);
    });


test("allows check-in 10 minutes before reservation", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, 10);

    const result = await checkInReservation(
        reservation._id.toString()
    );

    expect(result.status).toBe("seated");

    const updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.operationalStatus).toBe("occupied");
});

test("rejects check-in more than 15 minutes early", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, 16);

    await expect(
        checkInReservation(reservation._id.toString())
    ).rejects.toMatchObject({
        statusCode: 409
    });
});

test("rejects check-in more than 30 minutes late", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await createReservation(
        customerId,
        createBookingInput(
            table._id,
            getFutureTime(),
            120
        )
    );

    const lateStartTime = new Date(Date.now() - 31 * 60 * 1000);

    await Reservation.updateOne(
        { _id: reservation._id },
        { $set: { startTime: lateStartTime } }
    );

    await expect(
        checkInReservation(reservation._id.toString())
    ).rejects.toMatchObject({
        statusCode: 409
    });
});

test("completes dining and releases table after cleaning", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, 10);

    await checkInReservation(reservation._id.toString());

    const completed = await completeReservation(
        reservation._id.toString()
    );

    expect(completed.status).toBe("completed");

    let updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.operationalStatus).toBe("cleaning");

    await finishTableCleaning(table._id.toString());

    updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.operationalStatus).toBe("available");
});

test("prevents a second check-in for the same reservation", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, 10);

    await checkInReservation(reservation._id.toString());

    await expect(
        checkInReservation(reservation._id.toString())
    ).rejects.toMatchObject({
        statusCode: 404
    });
});


});

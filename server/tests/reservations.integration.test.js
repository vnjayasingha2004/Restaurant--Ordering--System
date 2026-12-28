
require("dotenv").config();

const mongoose = require("mongoose");

const {
    Reservation
} = require("../dist/modules/reservations/reservation.model");

const { User } = require("../dist/modules/users/user.model");

const {
    DiningTable
} = require("../dist/modules/tables/table.model");

const {
    createReservation,
    createPhoneReservation,
    moveReservation,
    getAvailableTables,
    cancelReservation
} = require("../dist/modules/reservations/reservation.service");

const {
    checkInReservation,
    completeReservation,
    finishTableCleaning,
    markNoShow,
    getAllReservations,
    releaseOldBookingLocks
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

    test("keeps the cellar bottle the guest asked for", async () => {
        const table = await createTestTable();
        const customerId = new mongoose.Types.ObjectId().toString();

        const reservation = await createReservation(customerId, {
            ...createBookingInput(table._id, getFutureTime(), 120),
            cellarPick: "Barolo 2016"
        });

        const saved = await Reservation.findById(reservation._id);

        expect(saved.cellarPick).toBe("Barolo 2016");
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


describe("Closing time", () => {
    const cases = [
        ["22:30", 60, true],
        ["22:30", 90, false],
        ["19:30", 240, true],
        ["20:00", 240, false]
    ];

    test.each(cases)("a table at %s for %i minutes: allowed is %s", async (clock, durationMinutes, allowed) => {
        const table = await createTestTable();
        const startTime = getFutureTime(2, clock);

        const attempts = [
            () => getAvailableTables({
                startTime: startTime.toISOString(),
                durationMinutes,
                guestCount: 2
            }),
            () => createReservation(
                new mongoose.Types.ObjectId().toString(),
                createBookingInput(table._id, startTime, durationMinutes)
            ),
            () => createPhoneReservation(new mongoose.Types.ObjectId().toString(), {
                ...createBookingInput(table._id, getFutureTime(3, clock), durationMinutes),
                guestName: "Late Guest",
                guestPhone: "077 123 4567"
            })
        ];

        for (const attempt of attempts) {
            if (allowed) {
                await expect(attempt()).resolves.toBeDefined();
            } else {
                await expect(attempt()).rejects.toMatchObject({
                    statusCode: 400,
                    message: "We close at 23.55. Choose an earlier time or a shorter stay"
                });
            }
        }
    });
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

test("seats guests who come more than 30 minutes late", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, -31);

    const result = await checkInReservation(reservation._id.toString());

    expect(result.status).toBe("seated");
});

test("rejects check-in after the booking has ended", async () => {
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

    await Reservation.updateOne(
        { _id: reservation._id },
        {
            $set: {
                startTime: new Date(Date.now() - 121 * 60 * 1000),
                endTime: new Date(Date.now() - 60 * 1000)
            }
        }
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



test("frees the rest of the slot when dining is completed", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, 10);

    await checkInReservation(reservation._id.toString());
    await completeReservation(reservation._id.toString());

    const updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.bookingLocks).toHaveLength(0);
});

test("marks a late booking as a no-show and frees the table", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, -31);

    const result = await markNoShow(reservation._id.toString());

    expect(result.status).toBe("no_show");

    const updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.bookingLocks).toHaveLength(0);
});

test("refuses a no-show before the guests are 30 minutes late", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const reservation = await bookStartingIn(table, customerId, -10);

    await expect(
        markNoShow(reservation._id.toString())
    ).rejects.toMatchObject({
        statusCode: 409
    });
});

test("lists only the bookings for the chosen day", async () => {
    const table = await createTestTable();

    const customerId = new mongoose.Types.ObjectId().toString();

    const first = await createReservation(
        customerId,
        createBookingInput(table._id, getFutureTime(3), 60)
    );

    await createReservation(
        customerId,
        createBookingInput(table._id, getFutureTime(4), 60)
    );

    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" })
        .format(getFutureTime(3));

    const list = await getAllReservations(day);
    const ids = list.map((item) => item._id.toString());

    expect(ids).toContain(first._id.toString());
    expect(list.every((item) => item.startTime >= new Date(`${day}T00:00:00+05:30`))).toBe(true);
    expect(list.every((item) => item.startTime < new Date(`${day}T23:59:59+05:30`))).toBe(true);

    await expect(getAllReservations("not-a-date")).rejects.toMatchObject({
        statusCode: 400
    });
});

test("clears booking locks that ended more than a day ago", async () => {
    const table = await createTestTable();

    const old = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    await DiningTable.updateOne(
        { _id: table._id },
        {
            $push: {
                bookingLocks: {
                    reservationId: new mongoose.Types.ObjectId(),
                    startTime: old,
                    blockedUntil: new Date(old.getTime() + 2 * 60 * 60 * 1000)
                }
            }
        }
    );

    await releaseOldBookingLocks();

    const updatedTable = await DiningTable.findById(table._id);

    expect(updatedTable.bookingLocks).toHaveLength(0);
});

    test("a customer can hold three upcoming bookings, even with parallel requests", async () => {
        const stamp = new mongoose.Types.ObjectId().toString();
        const user = await User.create({
            firstName: "Limit",
            lastName: "Test",
            username: `limit_${stamp}`.slice(0, 32),
            email: `${stamp}@limit-test.example`,
            passwordHash: "not-used"
        });
        const customerId = user._id.toString();

        try {
            const tables = await Promise.all(Array.from({ length: 6 }, () => createTestTable()));
            const results = await Promise.allSettled(tables.map(table =>
                createReservation(customerId, createBookingInput(table._id, getFutureTime()))
            ));

            expect(results.filter(result => result.status === "fulfilled")).toHaveLength(3);
            expect(await Reservation.countDocuments({ customerId })).toBe(3);

            for (const result of results.filter(item => item.status === "rejected")) {
                expect(result.reason.statusCode).toBe(409);
            }
        } finally {
            await User.deleteOne({ _id: user._id });
        }
    });

    test("sending the same booking twice keeps one booking", async () => {
        const table = await createTestTable();
        const customerId = new mongoose.Types.ObjectId().toString();
        const input = createBookingInput(table._id, getFutureTime());

        const first = await createReservation(customerId, input);
        const second = await createReservation(customerId, input);

        expect(String(second._id)).toBe(String(first._id));
        expect(await Reservation.countDocuments({ customerId })).toBe(1);
    });

    test("staff can add and cancel a phone booking", async () => {
        const table = await createTestTable();
        const staffId = new mongoose.Types.ObjectId().toString();
        const reservation = await createPhoneReservation(staffId, {
            ...createBookingInput(table._id, getFutureTime()),
            guestName: "Nimal Perera",
            guestPhone: "077 123 4567"
        });

        expect(reservation.guestName).toBe("Nimal Perera");
        expect(reservation.customerId).toBeUndefined();

        const cancelled = await cancelReservation(String(reservation._id), staffId, true);
        const freed = await DiningTable.findById(table._id);

        expect(cancelled.status).toBe("cancelled");
        expect(freed.bookingLocks).toHaveLength(0);
    });

    test("another customer cannot cancel someone's booking", async () => {
        const table = await createTestTable();
        const reservation = await createReservation(
            new mongoose.Types.ObjectId().toString(),
            createBookingInput(table._id, getFutureTime())
        );

        await expect(
            cancelReservation(String(reservation._id), new mongoose.Types.ObjectId().toString())
        ).rejects.toMatchObject({ statusCode: 404 });
    });

    test("moving a booking frees the old table and takes the new one", async () => {
        const [from, to, small] = await Promise.all([
            createTestTable(),
            createTestTable(),
            createTestTable(1)
        ]);
        const reservation = await createReservation(
            new mongoose.Types.ObjectId().toString(),
            createBookingInput(from._id, getFutureTime())
        );
        const id = String(reservation._id);

        await expect(moveReservation(id, String(small._id))).rejects.toMatchObject({ statusCode: 409 });

        await moveReservation(id, String(to._id));

        const [oldTable, newTable, saved] = await Promise.all([
            DiningTable.findById(from._id),
            DiningTable.findById(to._id),
            Reservation.findById(id)
        ]);

        expect(oldTable.bookingLocks).toHaveLength(0);
        expect(newTable.bookingLocks).toHaveLength(1);
        expect(String(saved.tableId)).toBe(String(to._id));
    });
});

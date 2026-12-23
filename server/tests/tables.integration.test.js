require("dotenv").config();

const mongoose = require("mongoose");

const { Reservation } = require("../dist/modules/reservations/reservation.model");
const { DiningTable } = require("../dist/modules/tables/table.model");

const {
    getTables,
    createTable,
    updateTable,
    setTableMaintenance,
    removeTable
} = require("../dist/modules/tables/table.service");

jest.setTimeout(30000);

const createdTableIds = [];

async function addTable(capacity = 4) {
    const table = await createTable({
        tableNumber: `T-${new mongoose.Types.ObjectId().toString().slice(-8)}`,
        capacity
    });

    createdTableIds.push(table._id);

    return table;
}

describe("Table Integration Tests", () => {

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

        await mongoose.connect(uri);
        await DiningTable.init();
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            await DiningTable.deleteMany({
                _id: {
                    $in: createdTableIds
                }
            });

            await mongoose.disconnect();
        }
    });

    test("creates a table", async () => {
        const table = await addTable(6);

        expect(table.capacity).toBe(6);
        expect(table.operationalStatus).toBe("available");
    });

    test("rejects a duplicate table number", async () => {
        const table = await addTable();

        await expect(
            createTable({
                tableNumber: table.tableNumber,
                capacity: 2
            })
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("lists tables without booking locks", async () => {
        const table = await addTable();

        const tables = await getTables();
        const found = tables.find(t => String(t._id) === String(table._id));

        expect(found).toBeDefined();
        expect(found.bookingLocks).toBeUndefined();
    });

    test("updates a table", async () => {
        const table = await addTable();

        const updated = await updateTable(table._id.toString(), {
            capacity: 8
        });

        expect(updated.capacity).toBe(8);
    });

    test("closes and reopens a table for maintenance", async () => {
        const table = await addTable();
        const tableId = table._id.toString();

        const closed = await setTableMaintenance(tableId, true);
        expect(closed.operationalStatus).toBe("maintenance");

        const reopened = await setTableMaintenance(tableId, false);
        expect(reopened.operationalStatus).toBe("available");
    });

    test("an occupied table cannot be closed for maintenance", async () => {
        const table = await addTable();

        await DiningTable.updateOne(
            { _id: table._id },
            { $set: { operationalStatus: "occupied" } }
        );

        await expect(
            setTableMaintenance(table._id.toString(), true)
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("will not remove a table with upcoming bookings", async () => {
        const table = await addTable();

        await DiningTable.updateOne(
            { _id: table._id },
            {
                $push: {
                    bookingLocks: {
                        reservationId: new mongoose.Types.ObjectId(),
                        startTime: new Date(Date.now() + 86400000),
                        blockedUntil: new Date(Date.now() + 93600000)
                    }
                }
            }
        );

        await expect(
            removeTable(table._id.toString())
        ).rejects.toMatchObject({
            statusCode: 409
        });
    });

    test("removes a table with no bookings", async () => {
        const table = await addTable();

        const removed = await removeTable(table._id.toString());

        expect(removed.isActive).toBe(false);
    });

    test("a table booked in the next 24 hours cannot be closed", async () => {
        const table = await addTable();
        const inHours = hours => new Date(Date.now() + hours * 60 * 60 * 1000);

        const lock = (from, until) => DiningTable.updateOne(
            { _id: table._id },
            {
                bookingLocks: [{
                    reservationId: new mongoose.Types.ObjectId(),
                    startTime: inHours(from),
                    blockedUntil: inHours(until)
                }]
            }
        );

        await lock(3, 5);
        await expect(setTableMaintenance(String(table._id), true)).rejects.toMatchObject({ statusCode: 409 });

        await lock(72, 74);
        const closed = await setTableMaintenance(String(table._id), true);

        expect(closed.operationalStatus).toBe("maintenance");
    });

    test("seats cannot drop below a booked party", async () => {
        const table = await addTable(4);
        const startTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const reservation = await Reservation.create({
            customerId: new mongoose.Types.ObjectId(),
            tableId: table._id,
            startTime,
            endTime: new Date(startTime.getTime() + 60 * 60 * 1000),
            durationMinutes: 60,
            guestCount: 4
        });

        try {
            await expect(updateTable(String(table._id), { capacity: 2 })).rejects.toMatchObject({ statusCode: 409 });
            await expect(updateTable(String(table._id), { isActive: false })).rejects.toMatchObject({ statusCode: 409 });

            const updated = await updateTable(String(table._id), { capacity: 6 });

            expect(updated.capacity).toBe(6);
        } finally {
            await Reservation.deleteOne({ _id: reservation._id });
        }
    });
});

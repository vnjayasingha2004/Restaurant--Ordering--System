import "dotenv/config";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database";
import { DiningTable } from "../modules/tables/table.model";

const TABLES = [
    { tableNumber: "T01", capacity: 2 },
    { tableNumber: "T02", capacity: 2 },
    { tableNumber: "T03", capacity: 2 },
    { tableNumber: "T04", capacity: 4 },
    { tableNumber: "T05", capacity: 4 },
    { tableNumber: "T06", capacity: 4 },
    { tableNumber: "T07", capacity: 4 },
    { tableNumber: "T08", capacity: 4 },
    { tableNumber: "T09", capacity: 6 }
];

async function main() {
    if (process.env.CONFIRM_TABLE_SEED !== "true") {
        throw new Error(
            "Table seed not confirmed. Set CONFIRM_TABLE_SEED=true."
        );
    }

    const expectedDatabase = process.env.TABLE_SEED_DATABASE;

    if (!expectedDatabase) {
        throw new Error(
            "TABLE_SEED_DATABASE must contain the expected database name."
        );
    }

    try {
        await connectDatabase();

        const actualDatabase = mongoose.connection.name;

        console.log("Connected database:", actualDatabase);

        if (actualDatabase !== expectedDatabase) {
            throw new Error(
                `Database mismatch. Expected ${expectedDatabase}, connected to ${actualDatabase}.`
            );
        }

        const result = await DiningTable.bulkWrite(
            TABLES.map(table => ({
                updateOne: {
                    filter: { tableNumber: table.tableNumber },
                    update: { $setOnInsert: table },
                    upsert: true
                }
            }))
        );

        console.log("Tables added:", result.upsertedCount);
        console.log("Tables already there:", TABLES.length - result.upsertedCount);
    } finally {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
}

main().catch(error => {
    console.error("Table seed failed:", error);
    process.exitCode = 1;
});

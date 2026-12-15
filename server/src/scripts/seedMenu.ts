
import "dotenv/config";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database";
import { seedMenuCatalog } from "../modules/menu/menu.seed";

async function main() {
    if (process.env.CONFIRM_MENU_SEED !== "true") {
        throw new Error(
            "Menu seed not confirmed. Set CONFIRM_MENU_SEED=true."
        );
    }

    const expectedDatabase = process.env.MENU_SEED_DATABASE;

    if (!expectedDatabase) {
        throw new Error(
            "MENU_SEED_DATABASE must contain the expected database name."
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

        console.log("Starting menu catalog import...");

        const result = await seedMenuCatalog();

        console.log("Menu catalog import completed!");
        console.log(result);
    } finally {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
}

main().catch(error => {
    console.error("Menu catalog import failed:", error);
    process.exitCode = 1;
});

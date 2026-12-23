import "dotenv/config";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database";
import { createAccount } from "../modules/users/auth.service";
import { newPassword } from "../modules/users/auth.validation";
import { User, UserRole } from "../modules/users/user.model";

const ACCOUNTS: { role: UserRole; firstName: string; lastName: string }[] = [
    { role: "customer", firstName: "Test", lastName: "Customer" },
    { role: "staff", firstName: "Test", lastName: "Staff" },
    { role: "courier", firstName: "Test", lastName: "Courier" },
    { role: "admin", firstName: "Test", lastName: "Admin" }
];

async function main() {
    const password = process.env.SEED_ACCOUNT_PASSWORD;

    if (!password || !newPassword.safeParse(password).success) {
        throw new Error(
            "Set SEED_ACCOUNT_PASSWORD to 8 or more characters, with a capital letter, a small letter, a number and a special character."
        );
    }

    const expectedDatabase = process.env.ACCOUNT_SEED_DATABASE;

    if (!expectedDatabase) {
        throw new Error(
            "ACCOUNT_SEED_DATABASE must contain the expected database name."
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

        for (const account of ACCOUNTS) {
            const username = `test_${account.role}`;

            if (await User.exists({ username })) {
                console.log("Already there:", username);
                continue;
            }

            await createAccount({
                ...account,
                username,
                email: `${account.role}@example.test`,
                phone: "+94 11 234 5678",
                password
            });

            console.log("Added:", username);
        }
    } finally {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
}

main().catch(error => {
    console.error("Account seed failed:", error);
    process.exitCode = 1;
});

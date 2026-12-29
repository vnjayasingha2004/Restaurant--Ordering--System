import "dotenv/config";
import { mailConfig } from "./modules/users/email";
import { AuthCode, CodeCount } from "./modules/users/authCode.model";
import { User } from "./modules/users/user.model";
import app from "./app";
import { connectDatabase } from "./config/database";
import { createServer } from "node:http";
import { checkSocketSessions, initializeSocket } from "./sockets/socket";
import { cancelUnpaidOrders } from "./modules/payments/payment.service";
import { releaseOldBookingLocks } from "./modules/reservations/reservation.service";

const PORT = Number(process.env.PORT || 5000);

const httpServer = createServer(app);

initializeSocket(httpServer);

async function startServer() {
    try {
        mailConfig();
    } catch (error) {
        console.warn(`Emails are off. ${(error as Error).message}`);
    }

    try {
        await connectDatabase();
        await Promise.all([AuthCode.init(), CodeCount.init(), User.init()]);

        const clearLocks = () => {
            releaseOldBookingLocks().catch(() => {
                console.error("Could not clear old booking locks");
            });
        };

        clearLocks();
        setInterval(clearLocks, 60 * 60 * 1000).unref();

        const cancelUnpaid = () => {
            cancelUnpaidOrders().catch(() => {
                console.error("Could not cancel unpaid orders");
            });
        };

        cancelUnpaid();

        setInterval(() => {
            checkSocketSessions().catch(() => {
                console.error("Could not check the live connections");
            });

            cancelUnpaid();
        }, 60 * 1000).unref();

        httpServer.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start the server:", (error as Error).message);
        process.exit(1);
    }
}

startServer();
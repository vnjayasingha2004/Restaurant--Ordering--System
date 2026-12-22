import "dotenv/config";
import { mailConfig } from "./modules/users/email";
import { AuthCode } from "./modules/users/authCode.model";
import { User } from "./modules/users/user.model";
import app from "./app";
import { connectDatabase } from "./config/database";
import { createServer } from "node:http";
import { initializeSocket } from "./sockets/socket";

const PORT = Number(process.env.PORT || 5000);

const httpServer = createServer(app);

initializeSocket(httpServer);

async function startServer() {
    try {
        mailConfig();
    } catch (error) {
        console.error((error as Error).message);
        process.exit(1);
    }
    try {
        await connectDatabase();
        await Promise.all([AuthCode.init(), User.init()]);

        httpServer.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch {
        console.error("Failed to start the server");
        process.exit(1);
    }
}

startServer();
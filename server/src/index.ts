import "dotenv/config";
import app from "./app";
import { connectDatabase } from "./config/database";
import { createServer } from "node:http";
import { initializeSocket } from "./sockets/socket";

const PORT = Number(process.env.PORT || 5000);

const httpServer = createServer(app);

initializeSocket(httpServer);

async function startServer() {
    try {
        await connectDatabase();

       httpServer.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch {
        console.error("Failed to start the server");
        process.exit(1);
    }
}

startServer();
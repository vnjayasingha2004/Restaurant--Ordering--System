import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json());

app.get("/api/health", (req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        success: connected,
        message: "Restaurant Ordering API is running",
        database: connected ? "connected" : "disconnected"
    });
});

async function startServer() {
    try {
        await connectDatabase();

        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch {
        console.error("Failed to connect to the database");
        process.exit(1);
    }
}

startServer();

import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import { errorHandler } from "./middleware/errorHandler";
import { loadUser } from "./middleware/loadUser";
import authRoutes from "./modules/users/auth.routes";
import reservationRoutes from "./modules/reservations/reservation.routes";
import tableRoutes from "./modules/tables/table.routes";
import orderRoutes from "./modules/orders/order.routes";
import menuRoutes from "./modules/menu/menu.routes";
import categoryRoutes from "./modules/categories/category.routes";

const app = express();

app.disable("x-powered-by");

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
});

const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({
    origin: clientUrl,
    credentials: true
}));

app.use((req, res, next) => {
    const origin = req.headers.origin;
    const safe = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";

    if (!safe && origin && origin !== clientUrl) {
        return res.status(403).json({
            success: false,
            message: "Request blocked"
        });
    }

    next();
});

app.use(express.json());

app.use(loadUser);

app.get("/api/health", (req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        success: connected,
        message: "Restaurant Ordering API is running",
        database: connected ? "connected" : "disconnected"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/categories", categoryRoutes);


app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

app.use(errorHandler);

export default app;

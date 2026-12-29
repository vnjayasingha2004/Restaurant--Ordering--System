
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { errorHandler } from "./middleware/errorHandler";
import { loadUser } from "./middleware/loadUser";
import { rateLimit } from "./middleware/rateLimit";
import { getClientUrl } from "./utils/clientUrl";
import authRoutes from "./modules/users/auth.routes";
import reservationRoutes from "./modules/reservations/reservation.routes";
import tableRoutes from "./modules/tables/table.routes";
import orderRoutes from "./modules/orders/order.routes";
import paymentRoutes from "./modules/payments/payment.routes";
import menuRoutes from "./modules/menu/menu.routes";
import categoryRoutes from "./modules/categories/category.routes";

const app = express();

const isProduction = process.env.NODE_ENV === "production";
const siteFolder = join(__dirname, "../../client/dist");

const SITE_POLICY = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' blob:",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https://tile.openstreetmap.org",
    "connect-src 'self' data: blob: https://nominatim.openstreetmap.org https://router.project-osrm.org",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk",
    "frame-ancestors 'none'"
].join("; ");

app.disable("x-powered-by");
app.set("trust proxy", Number(process.env.TRUST_PROXY || 0));

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

    if (isProduction) {
        res.setHeader("Strict-Transport-Security", "max-age=15552000");
        res.setHeader("Content-Security-Policy", SITE_POLICY);
    }

    next();
});

const clientUrl = getClientUrl();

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

app.use("/api", rateLimit(600, 1, "Too many requests. Please slow down."));

app.use(express.json());

app.use("/api", loadUser);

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
app.use("/api/payments", paymentRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/categories", categoryRoutes);

if (isProduction && existsSync(siteFolder)) {
    app.use("/assets", express.static(join(siteFolder, "assets"), {
        immutable: true,
        maxAge: "1y",
        fallthrough: false
    }));
    app.use(express.static(siteFolder));

    app.get(/^\/(?!api\/|socket\.io\/)/, (req, res) => {
        res.sendFile(join(siteFolder, "index.html"));
    });
}

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

app.use(errorHandler);

export default app;

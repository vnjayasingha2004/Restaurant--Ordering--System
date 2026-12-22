import { RequestHandler } from "express";

export function rateLimit(
    max: number,
    windowMinutes: number,
    message = "Too many orders from this connection. Please try again later."
): RequestHandler {
    const windowMs = windowMinutes * 60 * 1000;
    const hits = new Map<string, number[]>();

    return (req, res, next) => {
        const now = Date.now();
        const key = req.ip ?? "unknown";
        const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

        if (recent.length >= max) {
            hits.set(key, recent);
            res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
            return res.status(429).json({
                success: false,
                message
            });
        }

        recent.push(now);
        hits.set(key, recent);

        if (hits.size > 5000) {
            for (const [ip, times] of hits) {
                if (times.every((time) => now - time >= windowMs)) {
                    hits.delete(ip);
                }
            }
        }

        next();
    };
}

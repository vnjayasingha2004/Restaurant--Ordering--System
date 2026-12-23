import { RequestHandler } from "express";

export function rateLimit(
    max: number,
    windowMinutes: number,
    message = "Too many orders from this connection. Please try again later."
): RequestHandler {
    const windowMs = windowMinutes * 60 * 1000;
    const hits = new Map<string, { count: number; resetAt: number }>();

    return (req, res, next) => {
        const now = Date.now();
        const key = req.ip ?? "unknown";
        const current = hits.get(key);
        const recent = current && current.resetAt > now
            ? current
            : { count: 0, resetAt: now + windowMs };

        if (recent.count >= max) {
            res.setHeader("Retry-After", Math.ceil((recent.resetAt - now) / 1000));
            return res.status(429).json({
                success: false,
                message
            });
        }

        recent.count += 1;
        hits.set(key, recent);

        if (hits.size > 5000) {
            for (const [ip, { resetAt }] of hits) {
                if (resetAt <= now) {
                    hits.delete(ip);
                }
            }
        }

        next();
    };
}

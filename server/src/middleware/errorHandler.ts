import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/ApiError";

export function errorHandler(
    err: Error & { type?: string; status?: number },
    req: Request,
    res: Response,
    next: NextFunction
) {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof ApiError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message
        });
    }

    if (err.type === "entity.parse.failed" || err.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "The request could not be read"
        });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "The request is too large"
        });
    }

    if (err.status && err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({
            success: false,
            message: err.status === 404 ? "Not found" : "The request could not be read"
        });
    }

    console.error(err.stack ?? err.name);

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
}

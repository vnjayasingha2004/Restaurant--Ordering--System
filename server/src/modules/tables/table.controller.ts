
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { finishTableCleaning } from "../reservations/reservation.service";
import { ApiError } from "../../utils/ApiError";

function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => Promise<unknown>
): RequestHandler {
    return (req, res, next) => {
        void handler(req, res, next).catch(next);
    };
}

function getParam(req: Request, name: string): string {
    const value = req.params[name];

    if (typeof value !== "string" || value.length === 0) {
        throw new ApiError(400, `Invalid ${name}`);
    }

    return value;
}

export const finishCleaning = asyncHandler(async (req, res) => {
    const tableId = getParam(req, "id");

    const table = await finishTableCleaning(tableId);

    res.status(200).json({
        success: true,
        message: "Table cleaning completed",
        data: table
    });
});

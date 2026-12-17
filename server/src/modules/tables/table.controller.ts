
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import { finishTableCleaning } from "../reservations/reservation.service";
import {
    getTables,
    createTable,
    updateTable,
    setTableMaintenance,
    removeTable
} from "./table.service";
import type {
    CreateTableBody,
    UpdateTableBody
} from "./table.validation";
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

export const getAll = asyncHandler(async (req, res) => {
    const tables = await getTables();

    res.status(200).json({
        success: true,
        message: "Tables retrieved successfully",
        data: tables
    });
});

export const create = asyncHandler(async (req, res) => {
    const table = await createTable(req.body as CreateTableBody);

    res.status(201).json({
        success: true,
        message: "Table created successfully",
        data: table
    });
});

export const update = asyncHandler(async (req, res) => {
    const table = await updateTable(
        getParam(req, "id"),
        req.body as UpdateTableBody
    );

    res.status(200).json({
        success: true,
        message: "Table updated successfully",
        data: table
    });
});

export const changeMaintenance = asyncHandler(async (req, res) => {
    const table = await setTableMaintenance(
        getParam(req, "id"),
        req.body.underMaintenance
    );

    res.status(200).json({
        success: true,
        message: "Table status updated",
        data: table
    });
});

export const remove = asyncHandler(async (req, res) => {
    await removeTable(getParam(req, "id"));

    res.status(200).json({
        success: true,
        message: "Table removed successfully"
    });
});

import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { DiningTable } from "./table.model";
import { notifyTablesChanged } from "../../sockets/socket";
import type {
    CreateTableBody,
    UpdateTableBody
} from "./table.validation";

function checkId(tableId: string) {
    if (!mongoose.isValidObjectId(tableId)) {
        throw new ApiError(400, "Invalid table ID");
    }
}

function isDuplicateError(error: unknown): boolean {
    return (error as { code?: number }).code === 11000;
}

export async function getTables() {
    return DiningTable.find()
        .select("-bookingLocks")
        .sort({ tableNumber: 1 })
        .lean();
}

export async function createTable(input: CreateTableBody) {
    try {
        const table = await DiningTable.create(input);

        notifyTablesChanged();

        return table;
    } catch (error) {
        if (isDuplicateError(error)) {
            throw new ApiError(409, "Table number already exists");
        }

        throw error;
    }
}

export async function updateTable(
    tableId: string,
    input: UpdateTableBody
) {
    checkId(tableId);

    try {
        const table = await DiningTable.findByIdAndUpdate(
            tableId,
            { $set: input },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("-bookingLocks");

        if (!table) {
            throw new ApiError(404, "Table not found");
        }

        notifyTablesChanged();

        return table;
    } catch (error) {
        if (isDuplicateError(error)) {
            throw new ApiError(409, "Table number already exists");
        }

        throw error;
    }
}

export async function setTableMaintenance(
    tableId: string,
    underMaintenance: boolean
) {
    checkId(tableId);

    const table = await DiningTable.findOneAndUpdate(
        {
            _id: tableId,
            operationalStatus: underMaintenance ? "available" : "maintenance"
        },
        {
            $set: {
                operationalStatus: underMaintenance ? "maintenance" : "available"
            }
        },
        { returnDocument: "after" }
    ).select("-bookingLocks");

    if (!table) {
        throw new ApiError(
            409,
            underMaintenance
                ? "Only a free table can be closed for maintenance"
                : "This table is not under maintenance"
        );
    }

    notifyTablesChanged();

    return table;
}

export async function removeTable(tableId: string) {
    checkId(tableId);

    const hasBookings = await DiningTable.exists({
        _id: tableId,
        "bookingLocks.blockedUntil": { $gt: new Date() }
    });

    if (hasBookings) {
        throw new ApiError(409, "This table has upcoming bookings");
    }

    const table = await DiningTable.findByIdAndUpdate(
        tableId,
        { $set: { isActive: false } },
        { returnDocument: "after" }
    ).select("-bookingLocks");

    if (!table) {
        throw new ApiError(404, "Table not found");
    }

    notifyTablesChanged();

    return table;
}

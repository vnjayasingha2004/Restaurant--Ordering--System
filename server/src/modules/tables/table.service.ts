import mongoose from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { Reservation } from "../reservations/reservation.model";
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

const DAY_MS = 24 * 60 * 60 * 1000;

async function checkBookingsStillFit(
    tableId: string,
    input: UpdateTableBody
) {
    const upcoming = {
        tableId,
        status: { $in: ["confirmed", "seated"] },
        endTime: { $gt: new Date() }
    };

    if (input.isActive === false && await Reservation.exists(upcoming)) {
        throw new ApiError(409, "This table has upcoming bookings. Move them first.");
    }

    if (
        input.capacity !== undefined &&
        await Reservation.exists({
            ...upcoming,
            guestCount: { $gt: input.capacity }
        })
    ) {
        throw new ApiError(
            409,
            "This table has a booking for more guests than that. Move it first."
        );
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
    await checkBookingsStillFit(tableId, input);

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

    const now = new Date();
    const nextDay = new Date(now.getTime() + DAY_MS);

    const bookedSoon = {
        $elemMatch: {
            startTime: { $lt: nextDay },
            blockedUntil: { $gt: now }
        }
    };

    if (
        underMaintenance &&
        await DiningTable.exists({ _id: tableId, bookingLocks: bookedSoon })
    ) {
        throw new ApiError(
            409,
            "This table is booked in the next 24 hours. Move those bookings to another table first."
        );
    }

    const table = await DiningTable.findOneAndUpdate(
        {
            _id: tableId,
            operationalStatus: underMaintenance ? "available" : "maintenance",
            ...(underMaintenance
                ? { bookingLocks: { $not: bookedSoon } }
                : {})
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


import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { Reservation } from "./reservation.model";
import { DiningTable } from "../tables/table.model";
import { createReservationSchema } from "./reservation.validation";
import { ApiError } from "../../utils/ApiError";
import {
    notifyStaffReservationCreated,
    notifyStaffReservationCancelled,
    notifyStaffReservationStatusUpdated,
    notifyTablesChanged
} from "../../sockets/socket";


const CLEANING_BUFFER_MINUTES = 15;

const allowedDurations = [60, 90, 120, 180, 240];

export async function getAvailableTables(input: {
    startTime: string;
    durationMinutes: number;
    guestCount: number;
}) {
    const startTime = new Date(input.startTime);

    if (Number.isNaN(startTime.getTime()) || startTime <= new Date()) {
        throw new ApiError(400, "Invalid reservation time");
    }

    if (!allowedDurations.includes(input.durationMinutes)) {
        throw new ApiError(400, "Invalid reservation duration");
    }

    if (!Number.isInteger(input.guestCount) || input.guestCount < 1) {
        throw new ApiError(400, "Invalid guest count");
    }

    const endTime = new Date(
        startTime.getTime() + input.durationMinutes * 60 * 1000
    );

    const blockedUntil = new Date(
        endTime.getTime() + CLEANING_BUFFER_MINUTES * 60 * 1000
    );

    return DiningTable.find({
        isActive: true,
        capacity: { $gte: input.guestCount },
        operationalStatus: { $ne: "maintenance" },

        bookingLocks: {
            $not: {
                $elemMatch: {
                    startTime: { $lt: blockedUntil },
                    blockedUntil: { $gt: startTime }
                }
            }
        }
    })
        .select("_id tableNumber capacity")
        .sort({ tableNumber: 1 });
}


export async function createReservation(
    customerId: string,
    input: z.infer<typeof createReservationSchema>
) {
    if (!Types.ObjectId.isValid(customerId)) {
        throw new ApiError(401, "Invalid customer account");
    }

    const validation = createReservationSchema.safeParse(input);

    if (!validation.success) {
        throw new ApiError(400, "Invalid reservation details");
    }

    const data = validation.data;
    const startTime = new Date(data.startTime);

    if (startTime <= new Date()) {
        throw new ApiError(400, "Cannot reserve a table in the past");
    }

    const endTime = new Date(
        startTime.getTime() + data.durationMinutes * 60 * 1000
    );

    const blockedUntil = new Date(
        endTime.getTime() + CLEANING_BUFFER_MINUTES * 60 * 1000
    );

    const table = await DiningTable.findOne({
        _id: data.tableId,
        isActive: true
    }).select("capacity operationalStatus");

    if (!table) {
        throw new ApiError(404, "Dining table not found");
    }

    if (table.capacity < data.guestCount) {
        throw new ApiError(400, "Table does not have enough seats");
    }

    if (table.operationalStatus === "maintenance") {
        throw new ApiError(409, "Table is under maintenance");
    }

    const reservationId = new Types.ObjectId();
    const session = await mongoose.startSession();

    let createdReservation: InstanceType<typeof Reservation> | null = null;

    try {
        await session.withTransaction(async () => {
            const lockedTable = await DiningTable.findOneAndUpdate(
                {
                    _id: data.tableId,
                    isActive: true,
                    capacity: { $gte: data.guestCount },
                    operationalStatus: { $ne: "maintenance" },

                    bookingLocks: {
                        $not: {
                            $elemMatch: {
                                startTime: { $lt: blockedUntil },
                                blockedUntil: { $gt: startTime }
                            }
                        }
                    }
                },
                {
                    $push: {
                        bookingLocks: {
                            reservationId,
                            startTime,
                            blockedUntil
                        }
                    }
                },
                {
                    returnDocument: "after",
                    session,
                    runValidators: true
                }
            );

            if (!lockedTable) {
                throw new ApiError(
                    409,
                    "This table is no longer available for the selected time"
                );
            }

            const reservation = new Reservation({
                _id: reservationId,
                customerId: new Types.ObjectId(customerId),
                tableId: data.tableId,
                startTime,
                endTime,
                durationMinutes: data.durationMinutes,
                guestCount: data.guestCount,
                notes: data.notes || "",
                status: "confirmed"
            });

            await reservation.save({ session });

            createdReservation = reservation;
        });

    } finally {
        await session.endSession();
    }

    if (!createdReservation) {
        throw new ApiError(500, "Reservation could not be created");
    }
    notifyStaffReservationCreated({
    reservationId: createdReservation._id.toString(),
    status: "confirmed",
    startTime: createdReservation.startTime.toISOString(),
    endTime: createdReservation.endTime.toISOString(),
    guestCount: createdReservation.guestCount
});

    return createdReservation;
}

//cancel

export async function cancelReservation(
    reservationId: string,
    customerId: string
) {
    if (
        !Types.ObjectId.isValid(reservationId) ||
        !Types.ObjectId.isValid(customerId)
    ) {
        throw new ApiError(400, "Invalid reservation details");
    }

    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const reservation = await Reservation.findOne({
                _id: reservationId,
                customerId
            }).session(session);

            if (!reservation) {
                throw new ApiError(404, "Reservation not found");
            }

            if (reservation.status !== "confirmed") {
                throw new ApiError(
                    409,
                    "This reservation cannot be cancelled"
                );
            }

            if (reservation.startTime <= new Date()) {
                throw new ApiError(
                    409,
                    "Reservations cannot be cancelled after their start time"
                );
            }

            reservation.status = "cancelled";

            await reservation.save({ session });

            const tableUpdate = await DiningTable.updateOne(
                {
                    _id: reservation.tableId
                },
                {
                    $pull: {
                        bookingLocks: {
                            reservationId: reservation._id
                        }
                    }
                },
                { session }
            );

            if (
                tableUpdate.matchedCount !== 1 ||
                tableUpdate.modifiedCount !== 1
            ) {
                throw new ApiError(
                    500,
                    "Could not release the table booking"
                );
            }
        });

        const cancelledReservation = await Reservation.findById(
    reservationId
);

if (cancelledReservation) {
    notifyStaffReservationCancelled(
        cancelledReservation._id.toString()
    );
}

return cancelledReservation;

    } finally {
        await session.endSession();
    }
}

//staff


export async function checkInReservation(reservationId: string) {
    if (!Types.ObjectId.isValid(reservationId)) {
        throw new ApiError(400, "Invalid reservation ID");
    }

    const session = await mongoose.startSession();

    try {
        const updatedReservation = await session.withTransaction(async () => {
            const reservation = await Reservation.findOne({
                _id: reservationId,
                status: "confirmed"
            }).session(session);

            if (!reservation) {
                throw new ApiError(
                    404,
                    "Confirmed reservation not found"
                );
            }

            const now = new Date();

            const earliestCheckIn = new Date(
                reservation.startTime.getTime() - 15 * 60 * 1000
            );

            const latestCheckIn = new Date(
                reservation.startTime.getTime() + 30 * 60 * 1000
            );

            if (now < earliestCheckIn || now > latestCheckIn) {
                throw new ApiError(
                    409,
                    "Check-in is allowed from 15 minutes before until 30 minutes after the reservation time"
                );
            }

            const table = await DiningTable.findOneAndUpdate(
                {
                    _id: reservation.tableId,
                    operationalStatus: "available",
                    "bookingLocks.reservationId": reservation._id
                },
                {
                    $set: {
                        operationalStatus: "occupied"
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!table) {
                throw new ApiError(
                    409,
                    "Table is not physically available"
                );
            }

            reservation.status = "seated";

            await reservation.save({ session });

            return reservation;
        });

        if (!updatedReservation) {
            throw new ApiError(
                500,
                "Reservation check-in failed"
            );
        }

        notifyStaffReservationStatusUpdated(
            updatedReservation._id.toString(),
            "seated"
        );

        return updatedReservation;

    } finally {
        await session.endSession();
    }
}


//reserve done


export async function completeReservation(reservationId: string) {
    if (!Types.ObjectId.isValid(reservationId)) {
        throw new ApiError(400, "Invalid reservation ID");
    }

    const session = await mongoose.startSession();

    try {
        const updatedReservation = await session.withTransaction(async () => {
            const reservation = await Reservation.findOne({
                _id: reservationId,
                status: "seated"
            }).session(session);

            if (!reservation) {
                throw new ApiError(
                    404,
                    "Active dining reservation not found"
                );
            }

            const table = await DiningTable.findOneAndUpdate(
                {
                    _id: reservation.tableId,
                    operationalStatus: "occupied"
                },
                {
                    $set: {
                        operationalStatus: "cleaning"
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!table) {
                throw new ApiError(
                    409,
                    "Table is not currently occupied"
                );
            }

            reservation.status = "completed";

            await reservation.save({ session });

            return reservation;
        });

        if (!updatedReservation) {
            throw new ApiError(
                500,
                "Reservation completion failed"
            );
        }

        notifyStaffReservationStatusUpdated(
            updatedReservation._id.toString(),
            "completed"
        );

        return updatedReservation;

    } finally {
        await session.endSession();
    }
}


//clean

export async function finishTableCleaning(tableId: string) {
    if (!Types.ObjectId.isValid(tableId)) {
        throw new ApiError(400, "Invalid table ID");
    }

    const table = await DiningTable.findOneAndUpdate(
        {
            _id: tableId,
            operationalStatus: "cleaning"
        },
        {
            $set: {
                operationalStatus: "available"
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!table) {
        throw new ApiError(
            409,
            "Table is not currently being cleaned"
        );
    }

    notifyTablesChanged();

    return table;
}


export async function getCustomerReservations(customerId: string) {
    if (!Types.ObjectId.isValid(customerId)) {
        throw new ApiError(401, "Invalid customer account");
    }

    return Reservation.find({ customerId })
        .populate("tableId", "tableNumber capacity")
        .sort({ startTime: -1 });
}

export async function getAllReservations() {
    return Reservation.find()
        .populate("tableId", "tableNumber capacity")
        .sort({ startTime: 1 });
}

export async function getReservationDetails(
    reservationId: string,
    customerId: string,
    isStaff: boolean
) {
    if (
        !Types.ObjectId.isValid(reservationId) ||
        !Types.ObjectId.isValid(customerId)
    ) {
        throw new ApiError(400, "Invalid reservation details");
    }

    const filter = isStaff
        ? { _id: reservationId }
        : { _id: reservationId, customerId };

    const reservation = await Reservation.findOne(filter)
        .populate("tableId", "tableNumber capacity");

    if (!reservation) {
        throw new ApiError(404, "Reservation not found");
    }

    return reservation;
}
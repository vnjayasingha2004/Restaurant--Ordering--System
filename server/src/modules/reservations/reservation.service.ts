import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { Reservation } from "./reservation.model";
import { DiningTable } from "../tables/table.model";
import { User } from "../users/user.model";
import {
    createReservationSchema,
    phoneReservationSchema
} from "./reservation.validation";
import { ApiError } from "../../utils/ApiError";
import {
    notifyStaffReservationCreated,
    notifyStaffReservationCancelled,
    notifyStaffReservationStatusUpdated,
    notifyTablesChanged
} from "../../sockets/socket";
import { getSriLankanMinutes } from "../menu/mealSchedule";

const CLEANING_BUFFER_MINUTES = 15;

const allowedDurations = [60, 90, 120, 180, 240];

const BOOK_AHEAD_DAYS = 60;
const SLOT_MINUTES = 30;
const FIRST_SEATING = 18 * 60;
const LAST_SEATING = 22 * 60 + 30;
const CLOSING = 23 * 60 + 55;
const MAX_UPCOMING_BOOKINGS = 3;

function checkBookingTime(startTime: Date, durationMinutes: number) {
    const latest = Date.now() + BOOK_AHEAD_DAYS * 24 * 60 * 60 * 1000;

    if (startTime.getTime() > latest) {
        throw new ApiError(400, `Tables can be booked up to ${BOOK_AHEAD_DAYS} days ahead`);
    }

    const minutes = getSriLankanMinutes(startTime);
    const onTheHalfHour =
        startTime.getUTCSeconds() === 0 &&
        startTime.getUTCMilliseconds() === 0 &&
        minutes % SLOT_MINUTES === 0;

    const inSeatingHours =
        minutes >= FIRST_SEATING &&
        minutes <= LAST_SEATING;

    if (!onTheHalfHour || !inSeatingHours) {
        throw new ApiError(400, "Tables can be booked from 18.00 to 22.30");
    }

    if (minutes + durationMinutes > CLOSING) {
        throw new ApiError(400, "We close at 23.55. Choose an earlier time or a shorter stay");
    }
}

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

    checkBookingTime(startTime, input.durationMinutes);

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

    return bookTable({ customerId }, validation.data);
}

export async function createPhoneReservation(
    staffId: string,
    input: z.infer<typeof phoneReservationSchema>
) {
    const { guestName, guestPhone, ...booking } = input;

    return bookTable({ guestName, guestPhone, bookedBy: staffId }, booking);
}

type BookedFor =
    | { customerId: string }
    | { guestName: string; guestPhone: string; bookedBy: string };

async function bookTable(
    bookedFor: BookedFor,
    data: z.infer<typeof createReservationSchema>
) {
    const startTime = new Date(data.startTime);

    if (startTime <= new Date()) {
        throw new ApiError(400, "Cannot reserve a table in the past");
    }

    checkBookingTime(startTime, data.durationMinutes);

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

    if ("customerId" in bookedFor) {
        const alreadyBooked = await Reservation.findOne({
            customerId: bookedFor.customerId,
            tableId: data.tableId,
            startTime,
            durationMinutes: data.durationMinutes,
            guestCount: data.guestCount,
            status: "confirmed"
        });

        if (alreadyBooked) {
            return alreadyBooked;
        }
    }

    const reservationId = new Types.ObjectId();
    const session = await mongoose.startSession();

    let createdReservation: InstanceType<typeof Reservation> | null = null;

    try {
        await session.withTransaction(async () => {
            if ("customerId" in bookedFor) {
                await checkBookingLimit(bookedFor.customerId, session);
            }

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
                ...bookedFor,
                tableId: data.tableId,
                startTime,
                endTime,
                durationMinutes: data.durationMinutes,
                guestCount: data.guestCount,
                notes: data.notes || "",
                cellarPick: data.cellarPick || "",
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

async function checkBookingLimit(
    customerId: string,
    session: mongoose.ClientSession
) {
    await User.updateOne(
        { _id: customerId },
        { $currentDate: { updatedAt: true } },
        { session }
    );

    const upcoming = await Reservation.countDocuments({
        customerId,
        status: "confirmed",
        startTime: { $gt: new Date() }
    }).session(session);

    if (upcoming >= MAX_UPCOMING_BOOKINGS) {
        throw new ApiError(
            409,
            `You already have ${MAX_UPCOMING_BOOKINGS} upcoming bookings. Cancel one first, or call us for a larger party`
        );
    }
}

export async function moveReservation(
    reservationId: string,
    tableId: string
) {
    if (!Types.ObjectId.isValid(reservationId)) {
        throw new ApiError(400, "Invalid reservation ID");
    }

    const session = await mongoose.startSession();

    try {
        const moved = await session.withTransaction(async () => {
            const reservation = await Reservation.findOne({
                _id: reservationId,
                status: "confirmed"
            }).session(session);

            if (!reservation) {
                throw new ApiError(404, "Confirmed reservation not found");
            }

            if (String(reservation.tableId) === tableId) {
                throw new ApiError(409, "The booking is already at this table");
            }

            const blockedUntil = new Date(
                reservation.endTime.getTime() + CLEANING_BUFFER_MINUTES * 60 * 1000
            );

            const newTable = await DiningTable.findOneAndUpdate(
                {
                    _id: tableId,
                    isActive: true,
                    capacity: { $gte: reservation.guestCount },
                    operationalStatus: { $ne: "maintenance" },

                    bookingLocks: {
                        $not: {
                            $elemMatch: {
                                startTime: { $lt: blockedUntil },
                                blockedUntil: { $gt: reservation.startTime }
                            }
                        }
                    }
                },
                {
                    $push: {
                        bookingLocks: {
                            reservationId: reservation._id,
                            startTime: reservation.startTime,
                            blockedUntil
                        }
                    }
                },
                { session }
            );

            if (!newTable) {
                throw new ApiError(
                    409,
                    "That table is too small, closed or taken at this time"
                );
            }

            await DiningTable.updateOne(
                { _id: reservation.tableId },
                { $pull: { bookingLocks: { reservationId: reservation._id } } },
                { session }
            );

            reservation.tableId = tableId;

            await reservation.save({ session });

            return reservation;
        });

        notifyTablesChanged();

        return moved;
    } finally {
        await session.endSession();
    }
}

export async function cancelReservation(
    reservationId: string,
    customerId: string,
    isStaff = false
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
            const reservation = await Reservation.findOne(
                isStaff
                    ? { _id: reservationId }
                    : { _id: reservationId, customerId }
            ).session(session);

            if (!reservation) {
                throw new ApiError(404, "Reservation not found");
            }

            if (reservation.status !== "confirmed") {
                throw new ApiError(
                    409,
                    "This reservation cannot be cancelled"
                );
            }

            if (!isStaff && reservation.startTime <= new Date()) {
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

            if (tableUpdate.matchedCount !== 1) {
                throw new ApiError(
                    500,
                    "Could not release the table booking"
                );
            }
        });

        const cancelledReservation = await Reservation.findById(reservationId);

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
                    },
                    $pull: {
                        bookingLocks: {
                            reservationId: reservation._id
                        }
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

const GUEST_FIELDS = "firstName lastName phone";

export async function getAllReservations(date?: string) {
    if (date === undefined) {
        return Reservation.find()
            .populate("tableId", "tableNumber capacity")
            .populate("customerId", GUEST_FIELDS)
            .sort({ startTime: 1 });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new ApiError(400, "Invalid date");
    }

    const dayStart = new Date(`${date}T00:00:00+05:30`);

    if (Number.isNaN(dayStart.getTime())) {
        throw new ApiError(400, "Invalid date");
    }

    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    return Reservation.find({
        startTime: { $gte: dayStart, $lt: dayEnd }
    })
        .populate("tableId", "tableNumber capacity")
        .populate("customerId", GUEST_FIELDS)
        .sort({ startTime: 1 });
}

export async function markNoShow(reservationId: string) {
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
                throw new ApiError(404, "Confirmed reservation not found");
            }

            const lateFrom = reservation.startTime.getTime() + 30 * 60 * 1000;

            if (Date.now() < lateFrom) {
                throw new ApiError(
                    409,
                    "A booking can be marked as a no-show 30 minutes after its time"
                );
            }

            reservation.status = "no_show";

            await reservation.save({ session });

            await DiningTable.updateOne(
                { _id: reservation.tableId },
                { $pull: { bookingLocks: { reservationId: reservation._id } } },
                { session }
            );

            return reservation;
        });

        if (!updatedReservation) {
            throw new ApiError(500, "Could not mark the no-show");
        }

        notifyStaffReservationStatusUpdated(
            updatedReservation._id.toString(),
            "no_show"
        );

        return updatedReservation;
    } finally {
        await session.endSession();
    }
}

export async function releaseOldBookingLocks() {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const result = await DiningTable.updateMany(
        { "bookingLocks.blockedUntil": { $lt: dayAgo } },
        { $pull: { bookingLocks: { blockedUntil: { $lt: dayAgo } } } }
    );

    return result.modifiedCount;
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

import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import {
    getAvailableTables,
    createReservation,
    cancelReservation,
    getCustomerReservations,
    getAllReservations,
    getReservationDetails,
    checkInReservation,
    completeReservation
} from "./reservation.service";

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

export const getAvailability = asyncHandler(async (req, res) => {
    const startTime = req.query.startTime;
    const durationMinutes = Number(req.query.durationMinutes);
    const guestCount = Number(req.query.guestCount);

    if (
        typeof startTime !== "string" ||
        !Number.isInteger(durationMinutes) ||
        !Number.isInteger(guestCount)
    ) {
        throw new ApiError(400, "Invalid availability search");
    }

    const tables = await getAvailableTables({
        startTime,
        durationMinutes,
        guestCount
    });

    res.status(200).json({
        success: true,
        data: tables
    });
});

export const create = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    const reservation = await createReservation(
        req.user.id,
        req.body
    );

    res.status(201).json({
        success: true,
        message: "Reservation created successfully",
        data: reservation
    });
});

export const getMine = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    const reservations = await getCustomerReservations(req.user.id);

    res.status(200).json({
        success: true,
        data: reservations
    });
});

export const getAll = asyncHandler(async (_req, res) => {
    const reservations = await getAllReservations();

    res.status(200).json({
        success: true,
        data: reservations
    });
});

export const getById = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    const isStaff =
        req.user.role === "staff" ||
        req.user.role === "admin";

    const reservation = await getReservationDetails(
        getParam(req, "id"),
        req.user.id,
        isStaff
    );

    res.status(200).json({
        success: true,
        data: reservation
    });
});

export const cancel = asyncHandler(async (req, res) => {
    if (!req.user) {
        throw new ApiError(401, "Authentication required");
    }

    const reservation = await cancelReservation(
        getParam(req, "id"),
        req.user.id
    );

    res.status(200).json({
        success: true,
        message: "Reservation cancelled successfully",
        data: reservation
    });
});

export const checkIn = asyncHandler(async (req, res) => {
    const reservation = await checkInReservation(
        getParam(req, "id")
    );

    res.status(200).json({
        success: true,
        message: "Customer checked in successfully",
        data: reservation
    });
});

export const complete = asyncHandler(async (req, res) => {
    const reservation = await completeReservation(
        getParam(req, "id")
    );

    res.status(200).json({
        success: true,
        message: "Reservation completed successfully",
        data: reservation
    });
});

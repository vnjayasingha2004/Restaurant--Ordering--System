
import { Server } from "socket.io";
import { Server as HttpServer } from "node:http";

interface ReservationCreatedPayload {
    reservationId: string;
    status: "confirmed";
    startTime: string;
    endTime: string;
    guestCount: number;
}

type ReservationStatus =
    | "seated"
    | "completed"
    | "cancelled"
    | "no_show";

interface ServerToClientEvents {
    "reservation:created": (
        payload: ReservationCreatedPayload
    ) => void;

    "reservation:cancelled": (
        payload: { reservationId: string }
    ) => void;

    "reservation:status-updated": (
        payload: {
            reservationId: string;
            status: ReservationStatus;
        }
    ) => void;
}

interface ClientToServerEvents {}
interface InterServerEvents {}

interface SocketData {
    userId?: string;
    role?: "customer" | "staff" | "admin" | "courier";
}

type RestaurantSocketServer = Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;

let io: RestaurantSocketServer | null = null;

export function initializeSocket(httpServer: HttpServer) {
    const clientUrl =
        process.env.CLIENT_URL || "http://localhost:5173";

    io = new Server(httpServer, {
        cors: {
            origin: clientUrl
        },
        transports: ["websocket"],
        allowRequest: (req, callback) => {
            callback(null, req.headers.origin === clientUrl);
        }
    });

    io.on("connection", (socket) => {
        console.log("Socket connected:", socket.id);

        socket.on("disconnect", () => {
            console.log("Socket disconnected:", socket.id);
        });
    });

    return io;
}

export function notifyStaffReservationCreated(
    payload: ReservationCreatedPayload
) {
    io?.to("staff").emit("reservation:created", payload);
}

export function notifyStaffReservationCancelled(
    reservationId: string
) {
    io?.to("staff").emit(
        "reservation:cancelled",
        { reservationId }
    );
}

export function notifyStaffReservationStatusUpdated(
    reservationId: string,
    status: ReservationStatus
) {
    io?.to("staff").emit(
        "reservation:status-updated",
        { reservationId, status }
    );
}

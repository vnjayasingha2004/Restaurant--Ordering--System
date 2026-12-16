
import { Server } from "socket.io";
import { Server as HttpServer } from "node:http";

import { getOrderTracking } from "../modules/orders/orderTracking.service";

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

interface OrderCreatedPayload {
    orderId: string;
    orderNumber: string;
    orderType: string;
    totalAmount: number;
    createdAt: string;
}

interface OrderStatusPayload {
    orderId: string;
    orderNumber: string;
    orderType: string;
    status: string;
    changedAt: string;
}

type JoinReply = (reply: {
    success: boolean;
    message?: string;
    orderNumber?: string;
}) => void;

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

    "order:created": (payload: OrderCreatedPayload) => void;

    "order:status-updated": (payload: OrderStatusPayload) => void;

    "tables:changed": () => void;

    "menu:changed": (payload: { itemId: string }) => void;
}

interface ClientToServerEvents {
    "order:watch": (trackingToken: string, reply: JoinReply) => void;
    "staff:join": (reply: JoinReply) => void;
    "rider:join": (reply: JoinReply) => void;
}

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

        socket.on("order:watch", async (trackingToken, reply) => {
            if (typeof reply !== "function") {
                return;
            }

            try {
                const order = await getOrderTracking(String(trackingToken));

                await socket.join(`order:${order.orderNumber}`);

                reply({
                    success: true,
                    orderNumber: order.orderNumber
                });
            } catch {
                reply({
                    success: false,
                    message: "Order not found"
                });
            }
        });

        socket.on("staff:join", async (reply) => {
            if (typeof reply !== "function") {
                return;
            }

            const role = socket.data.role;

            if (role !== "staff" && role !== "admin") {
                reply({ success: false, message: "Permission denied" });
                return;
            }

            await socket.join("staff");
            reply({ success: true });
        });

        socket.on("rider:join", async (reply) => {
            if (typeof reply !== "function") {
                return;
            }

            if (socket.data.role !== "courier") {
                reply({ success: false, message: "Permission denied" });
                return;
            }

            await socket.join("riders");
            reply({ success: true });
        });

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
    io?.emit("tables:changed");
}

export function notifyStaffReservationCancelled(
    reservationId: string
) {
    io?.to("staff").emit(
        "reservation:cancelled",
        { reservationId }
    );
    io?.emit("tables:changed");
}

export function notifyStaffReservationStatusUpdated(
    reservationId: string,
    status: ReservationStatus
) {
    io?.to("staff").emit(
        "reservation:status-updated",
        { reservationId, status }
    );
    io?.emit("tables:changed");
}

export function notifyOrderCreated(payload: OrderCreatedPayload) {
    io?.to("staff").emit("order:created", payload);
}

export function notifyOrderStatusUpdated(payload: OrderStatusPayload) {
    const rooms = ["staff", `order:${payload.orderNumber}`];

    if (payload.orderType === "delivery") {
        rooms.push("riders");
    }

    io?.to(rooms).emit("order:status-updated", payload);
}

export function notifyTablesChanged() {
    io?.emit("tables:changed");
}

export function notifyMenuChanged(itemId: string) {
    io?.emit("menu:changed", { itemId });
}

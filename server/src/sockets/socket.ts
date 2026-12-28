
import { Server } from "socket.io";
import { Server as HttpServer } from "node:http";

import { getOrderTracking } from "../modules/orders/orderTracking.service";
import { updateRiderLocation } from "../modules/orders/orderLocation.service";
import { getSessionUser } from "../modules/users/auth.service";
import { getClientUrl } from "../utils/clientUrl";
import { readCookie, SESSION_COOKIE } from "../utils/cookies";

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

interface RiderLocationPayload {
    orderNumber: string;
    lat: number;
    lng: number;
    updatedAt: string;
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

    "order:rider-location": (payload: RiderLocationPayload) => void;

    "tables:changed": () => void;

    "menu:changed": (payload: { itemId: string }) => void;
}

interface ClientToServerEvents {
    "order:watch": (trackingToken: string, reply: JoinReply) => void;
    "staff:join": (reply: JoinReply) => void;
    "rider:join": (reply: JoinReply) => void;
    "rider:location": (
        location: { orderId: string; lat: number; lng: number },
        reply: JoinReply
    ) => void;
}

interface InterServerEvents {}

interface SocketData {
    userId?: string;
    role?: "customer" | "staff" | "admin" | "courier";
    token?: string;
    watching?: number;
    lastLocationAt?: Record<string, number>;
}

type RestaurantSocketServer = Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;

const MAX_WATCHED_ORDERS = 20;

let io: RestaurantSocketServer | null = null;

export function initializeSocket(httpServer: HttpServer) {
    const clientUrl = getClientUrl();

    io = new Server(httpServer, {
        cors: {
            origin: clientUrl
        },
        transports: ["websocket"],
        maxHttpBufferSize: 10_000,
        allowRequest: (req, callback) => {
            callback(null, req.headers.origin === clientUrl);
        }
    });

    io.use((socket, next) => {
        const token = readCookie(socket.request.headers.cookie, SESSION_COOKIE);

        if (!token) {
            return next();
        }

        getSessionUser(token)
            .then((user) => {
                if (user) {
                    socket.data.role = user.role;
                    socket.data.userId = user.id;
                    socket.data.token = token;
                }

                next();
            })
            .catch(() => next());
    });

    io.on("connection", (socket) => {
        console.log("Socket connected:", socket.id);

        if (socket.data.userId) {
            void socket.join(`user:${socket.data.userId}`);
        }

        socket.on("order:watch", async (trackingToken, reply) => {
            if (typeof reply !== "function") {
                return;
            }

            const watching = (socket.data.watching ?? 0) + 1;

            if (watching > MAX_WATCHED_ORDERS) {
                reply({ success: false, message: "Too many orders" });
                return;
            }

            socket.data.watching = watching;

            try {
                const order = await getOrderTracking(String(trackingToken));

                const room = `order:${order.orderNumber}`;

                if (socket.rooms.has(room)) {
                    socket.data.watching = (socket.data.watching ?? 1) - 1;
                }

                await socket.join(room);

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

        socket.on("rider:location", async (location, reply) => {
            if (typeof reply !== "function") {
                return;
            }

            const riderId = socket.data.userId;

            if (socket.data.role !== "courier" || !riderId) {
                reply({ success: false, message: "Permission denied" });
                return;
            }

            const now = Date.now();
            const orderKey = String(location?.orderId);
            const sentAt = socket.data.lastLocationAt ?? {};

            if (sentAt[orderKey] && now - sentAt[orderKey] < 2000) {
                reply({ success: false, message: "Too many updates" });
                return;
            }

            socket.data.lastLocationAt = { ...sentAt, [orderKey]: now };

            try {
                const payload = await updateRiderLocation(
                    String(location?.orderId),
                    riderId,
                    location?.lat,
                    location?.lng
                );

                io?.to(["staff", `order:${payload.orderNumber}`])
                    .emit("order:rider-location", payload);

                reply({ success: true, orderNumber: payload.orderNumber });
            } catch {
                reply({
                    success: false,
                    message: "This order is not out for delivery with you"
                });
            }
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

export function disconnectUser(userId: string) {
    io?.in(`user:${userId}`).disconnectSockets(true);
}

export async function checkSocketSessions() {
    if (!io) {
        return;
    }

    for (const socket of io.sockets.sockets.values()) {
        const { token } = socket.data;

        if (token && !await getSessionUser(token)) {
            socket.disconnect(true);
        }
    }
}

export function notifyTablesChanged() {
    io?.emit("tables:changed");
}

export function notifyMenuChanged(itemId: string) {
    io?.emit("menu:changed", { itemId });
}

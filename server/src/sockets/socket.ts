import { Server } from "socket.io";
import { Server as HttpServer } from "node:http";

export function initializeSocket(httpServer: HttpServer) {
    const clientUrl =
        process.env.CLIENT_URL || "http://localhost:5173";

    const io = new Server(httpServer, {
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
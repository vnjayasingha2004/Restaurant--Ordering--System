// Ownership: Member 1 (project owner) — UI/UX.
//
// One Socket.IO connection for live order updates. In development Vite
// forwards /socket.io to the server (vite.config.ts).
import { io, type Socket } from "socket.io-client";

export type JoinReply = { success: boolean; message?: string; orderNumber?: string };

let socket: Socket | null = null;

export function getLiveSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL ? new URL(import.meta.env.VITE_API_URL).origin : undefined, {
      transports: ["websocket"],
      withCredentials: true,
    });
  }
  return socket;
}

export function emitWithReply(event: string, ...args: unknown[]): Promise<JoinReply> {
  return new Promise((resolve) => {
    getLiveSocket()
      .timeout(8000)
      .emit(event, ...args, (error: Error | null, reply: JoinReply) => {
        resolve(error ? { success: false, message: "No answer from the server" } : reply);
      });
  });
}

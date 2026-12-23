// Ownership: Member 1 (project owner) — UI/UX.
//
// One Socket.IO connection for live order updates. In development Vite
// forwards /socket.io to the server (vite.config.ts).
import { io, type Socket } from "socket.io-client";

import { SESSION_EVENT } from "./session";

export type JoinReply = { success: boolean; message?: string; orderNumber?: string };

let socket: Socket | null = null;

// The server reads who you are when the connection opens, so open a new one
// after signing in or out.
window.addEventListener(SESSION_EVENT, () => {
  if (socket) socket.disconnect().connect();
});

export function getLiveSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL ? new URL(import.meta.env.VITE_API_URL).origin : undefined, {
      transports: ["websocket"],
      withCredentials: true,
    });
    // The server closes the line when a session ends. Come back as a guest.
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") window.setTimeout(() => socket?.connect(), 1000);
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

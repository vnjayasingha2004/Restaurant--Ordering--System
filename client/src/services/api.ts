// Ownership: Member 1 (project owner) — UI/UX.
//
// One axios instance for the Express API. In development Vite proxies /api to
// the server (vite.config.ts); in production set VITE_API_URL if the API lives
// elsewhere. withCredentials so the session cookie travels.
import axios, { isAxiosError } from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api",
  withCredentials: true,
  timeout: 12_000,
});

/** Fired when who is signed in may have changed (services/session.ts listens). */
export const SESSION_EVENT = "lakeside:session";

// A 401 means the session has ended, so the page should ask who is signed in.
api.interceptors.response.use(undefined, (error: unknown) => {
  const isSignInCall = isAxiosError(error) && error.config?.url?.startsWith("/auth/");
  if (isAxiosError(error) && error.response?.status === 401 && !isSignInCall) {
    window.dispatchEvent(new Event(SESSION_EVENT));
  }
  return Promise.reject(error);
});

/** The server's envelope: { success, data } or { success: false, message }. */
export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type ApiFailure =
  | { kind: "auth"; status: 401 | 403; message: string }
  | { kind: "rejected"; status: number; message: string }
  | { kind: "unreachable"; message: string };

/** Sort any thrown error into what the UI needs to say about it. */
export function describeFailure(error: unknown): ApiFailure {
  if (isAxiosError<{ message?: string; errors?: { message: string }[] }>(error) && error.response) {
    const { status, data } = error.response;
    const message = data?.errors?.[0]?.message ?? data?.message ?? error.message;
    if (status === 401 || status === 403) return { kind: "auth", status, message };
    // A proxy with no server behind it answers 502/503/504.
    if (status >= 502 && status <= 504) return { kind: "unreachable", message };
    return { kind: "rejected", status, message };
  }
  return { kind: "unreachable", message: error instanceof Error ? error.message : String(error) };
}

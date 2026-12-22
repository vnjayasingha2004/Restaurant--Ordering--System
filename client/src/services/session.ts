// Ownership: Member 2 (authentication and roles).
//
// Who is signed in. The server keeps the session in an HttpOnly cookie, so the
// browser never sees the token: we just ask GET /api/auth/me, which answers
// with the user or null. Every useSession() listens for "lakeside:session",
// which the sign-in page fires after signing in or out, so the header and the
// other screens update at once.
import { useEffect, useState } from "react";

import { api, type ApiEnvelope } from "./api";

export type UserRole = "customer" | "staff" | "admin" | "courier";

export interface SessionUser {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  role: UserRole;
}

const SESSION_EVENT = "lakeside:session";

export async function getCurrentUser(): Promise<SessionUser | null> {
  const { data } = await api.get<ApiEnvelope<SessionUser | null>>("/auth/me");
  return data.data;
}

/** Tell every useSession() on the page to ask again. */
export function announceSessionChange() {
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export const SIGN_IN_PATH = "/sign-in";

export function signInHref(next: string): string {
  return `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`;
}

export type SessionState = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; user: SessionUser };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    const load = () => {
      getCurrentUser()
        .then((user) => {
          if (alive) setState(user ? { status: "signed-in", user } : { status: "signed-out" });
        })
        .catch(() => {
          if (alive) setState({ status: "signed-out" });
        });
    };
    load();
    window.addEventListener(SESSION_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(SESSION_EVENT, load);
    };
  }, []);

  return state;
}

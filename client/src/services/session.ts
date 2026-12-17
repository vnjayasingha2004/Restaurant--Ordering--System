// Ownership: Member 1 (project owner) — UI/UX.
//
// INTEGRATION POINT for sign-in (Member 2: authentication and roles).
// The ordering UI only asks "who is signed in?" and "where do I send someone
// to sign in?". Until accounts exist, nobody is signed in and checkout shows
// the "Sign in required" state. Replace the two bodies below; nothing else in
// the ordering UI needs to change.
import { useEffect, useState } from "react";

export type UserRole = "customer" | "staff" | "admin" | "courier";

export interface SessionUser {
  id: string;
  name: string;
  role: UserRole;
}

/** TODO(Member 2): return the signed-in user (e.g. GET /api/auth/me), or null. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  return null;
}

/**
 * The sign-in route. Today it is a holding page (pages/SignInPage.tsx);
 * TODO(Member 2): replace that page with the real sign-in form.
 * Links add ?next=<path to come back to>.
 */
export const SIGN_IN_PATH = "/sign-in";

export function signInHref(next: string): string {
  return `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`;
}

export type SessionState = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; user: SessionUser };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    getCurrentUser()
      .then((user) => {
        if (alive) setState(user ? { status: "signed-in", user } : { status: "signed-out" });
      })
      .catch(() => {
        if (alive) setState({ status: "signed-out" });
      });
    return () => {
      alive = false;
    };
  }, []);

  return state;
}

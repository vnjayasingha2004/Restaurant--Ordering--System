import { CookieOptions } from "express";

export const SESSION_COOKIE = "lakeside_session";

export function readCookie(header: string | undefined, name: string): string | null {
    if (!header) {
        return null;
    }

    for (const part of header.split(";")) {
        const index = part.indexOf("=");

        if (index === -1) {
            continue;
        }

        if (part.slice(0, index).trim() === name) {
            try {
                return decodeURIComponent(part.slice(index + 1).trim());
            } catch {
                return null;
            }
        }
    }

    return null;
}

export function sessionCookieOptions(maxAge?: number): CookieOptions {
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        ...(maxAge ? { maxAge } : {})
    };
}

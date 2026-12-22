import { ApiError } from "../../utils/ApiError";
import {
    Request,
    Response,
    NextFunction,
    RequestHandler
} from "express";

import {
    createAccount,
    getSessionUser,
    registerCustomer,
    requestPasswordReset,
    resendVerification,
    resetPassword,
    signIn,
    signOut,
    verifyEmail
} from "./auth.service";

import {
    readCookie,
    SESSION_COOKIE,
    sessionCookieOptions
} from "../../utils/cookies";

function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => Promise<unknown>
): RequestHandler {
    return (req, res, next) => {
        void handler(req, res, next).catch(next);
    };
}

export const register = asyncHandler(async (req, res) => {
    const result = await registerCustomer(req.body);

    res.status(201).json({
        success: true,
        message: "Account created. Check your email for the code.",
        data: result
    });
});

export const verify = asyncHandler(async (req, res) => {
    const result = await verifyEmail(req.body.email, req.body.code);

    res.status(200).json({
        success: true,
        message: "Email verified",
        data: result
    });
});

export const resend = asyncHandler(async (req, res) => {
    const result = await resendVerification(req.body.email);

    res.status(200).json({
        success: true,
        message: "If that account is waiting for a code, a new one is on its way.",
        data: result
    });
});

export const login = asyncHandler(async (req, res) => {
    const { identifier, password, remember } = req.body;
    const result = await signIn(identifier, password, remember);

    res.cookie(
        SESSION_COOKIE,
        result.token,
        sessionCookieOptions(remember ? result.lifetime : undefined)
    );

    res.status(200).json({
        success: true,
        message: "Signed in",
        data: result.user
    });
});

export const me = asyncHandler(async (req, res) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const user = token ? await getSessionUser(token) : null;

    res.status(200).json({
        success: true,
        data: user
    });
});

export const logout = asyncHandler(async (req, res) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);

    if (token) {
        await signOut(token);
    }

    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());

    res.status(200).json({
        success: true,
        message: "Signed out"
    });
});

export const forgot = asyncHandler(async (req, res) => {
    // Keep the HTTP answer independent of account existence, SMTP latency and cooldown.
    const email: string = req.body.email;
    void requestPasswordReset(email).catch(error => {
        if (!(error instanceof ApiError)) console.warn("[auth] Password reset request failed.");
    });
    const result = { email };

    res.status(200).json({
        success: true,
        message: "If eligible, check your inbox for a reset code. Allow one minute between requests.",
        data: result
    });
});

export const reset = asyncHandler(async (req, res) => {
    const result = await resetPassword(req.body.email, req.body.code, req.body.password);

    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());

    res.status(200).json({
        success: true,
        message: "Password updated",
        data: result
    });
});

export const addAccount = asyncHandler(async (req, res) => {
    const user = await createAccount(req.body);

    res.status(201).json({
        success: true,
        message: "Account created",
        data: user
    });
});

import { Router } from "express";

import {
    addAccount,
    changeAccountStatus,
    forgot,
    listTeam,
    login,
    logout,
    me,
    register,
    resend,
    reset,
    verify
} from "./auth.controller";

import {
    accountSchema,
    accountStatusSchema,
    emailOnlySchema,
    registerSchema,
    resetSchema,
    signInSchema,
    verifySchema
} from "./auth.validation";

import { rateLimit } from "../../middleware/rateLimit";
import { requireRole } from "../../middleware/requireRole";
import { validate } from "../../middleware/validate";

const router = Router();

const TOO_MANY = "Too many attempts from this connection. Please try again later.";

router.post(
    "/register",
    rateLimit(20, 60, TOO_MANY),
    validate(registerSchema),
    register
);

router.post(
    "/verify",
    rateLimit(20, 15, TOO_MANY),
    validate(verifySchema),
    verify
);

router.post(
    "/resend",
    rateLimit(10, 15, TOO_MANY),
    validate(emailOnlySchema),
    resend
);

router.post(
    "/login",
    rateLimit(30, 15, TOO_MANY),
    validate(signInSchema),
    login
);

router.get("/me", me);

router.post("/logout", logout);

router.post(
    "/forgot",
    rateLimit(10, 15, TOO_MANY),
    validate(emailOnlySchema),
    forgot
);

router.post(
    "/reset",
    rateLimit(20, 15, TOO_MANY),
    validate(resetSchema),
    reset
);

router.get(
    "/accounts",
    requireRole("admin"),
    listTeam
);

router.patch(
    "/accounts/:id",
    requireRole("admin"),
    validate(accountStatusSchema),
    changeAccountStatus
);

router.post(
    "/accounts",
    requireRole("admin"),
    validate(accountSchema),
    addAccount
);

export default router;

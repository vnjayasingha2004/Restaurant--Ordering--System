import { Types } from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { issueCode, useCode } from "./otp.service";
import {
    checkPassword,
    hashPassword,
    newSessionToken,
    sha256
} from "./password";
import { Session } from "./session.model";
import { User, UserRole } from "./user.model";

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;
const SHORT_SESSION_MS = 12 * 60 * 60 * 1000;
const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export interface PublicUser {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    role: UserRole;
}

export interface NewAccountInput {
    firstName: string;
    lastName: string;
    phone: string;
    username: string;
    email: string;
    password: string;
}

interface UserLike {
    _id: Types.ObjectId;
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    role: UserRole;
}

let dummyHash: Promise<string> | null = null;

function toPublicUser(user: UserLike): PublicUser {
    return {
        id: user._id.toString(),
        name: `${user.firstName} ${user.lastName}`.trim(),
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        role: user.role
    };
}

export async function registerCustomer(input: NewAccountInput) {
    const email = input.email.toLowerCase();
    const username = input.username.toLowerCase();

    const taken = await User.exists({ $or: [{ email }, { username }] });

    if (taken) {
        throw new ApiError(409, "That email or username is already in use.");
    }

    const user = await User.create({
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        username,
        email,
        passwordHash: await hashPassword(input.password),
        role: "customer"
    });

    await issueCode(user._id, email, "verify-email");
    return { email };
}

export async function resendVerification(emailInput: string) {
    const email = emailInput.toLowerCase();
    const user = await User.findOne({ email });

    if (!user || user.emailVerified) {
        return { email };
    }

    await issueCode(user._id, email, "verify-email");
    return { email };
}

export async function verifyEmail(emailInput: string, code: string) {
    const user = await User.findOne({ email: emailInput.toLowerCase() });

    if (!user) {
        throw new ApiError(400, "This code is no longer active. Ask for a new one.");
    }

    if (user.emailVerified) {
        throw new ApiError(400, "This code is no longer active. Sign in or request a new code.");
    }

    await useCode(user._id, "verify-email", code);

    user.emailVerified = true;
    await user.save();

    return { email: user.email };
}

export async function signIn(identifier: string, password: string, remember: boolean) {
    const name = identifier.trim().toLowerCase();
    const user = await User.findOne({
        $or: [{ email: name }, { username: name }]
    }).select("+passwordHash");

    if (!user) {
        dummyHash ??= hashPassword("not a real password");
        await checkPassword(password, await dummyHash);

        throw new ApiError(401, "Check your email or username and password.");
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
        throw new ApiError(429, "Too many attempts. Try again in 15 minutes.");
    }

    const correct = await checkPassword(password, user.passwordHash);

    if (!correct) {
        user.failedLogins += 1;

        if (user.failedLogins >= MAX_FAILED_LOGINS) {
            user.failedLogins = 0;
            user.lockedUntil = new Date(Date.now() + LOCK_MS);
        }

        await user.save();

        throw new ApiError(401, "Check your email or username and password.");
    }

    if (!user.emailVerified) {
        throw new ApiError(403, "Verify your email to finish setting up your account.");
    }

    user.failedLogins = 0;
    user.lockedUntil = null;
    await user.save();

    const token = newSessionToken();
    const lifetime = remember ? LONG_SESSION_MS : SHORT_SESSION_MS;

    await Session.create({
        userId: user._id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + lifetime)
    });

    return {
        token,
        lifetime,
        user: toPublicUser(user)
    };
}

export async function getSessionUser(token: string) {
    const session = await Session.findOne({
        tokenHash: sha256(token),
        expiresAt: { $gt: new Date() }
    });

    if (!session) {
        return null;
    }

    const user = await User.findById(session.userId);

    if (!user) {
        return null;
    }

    return toPublicUser(user);
}

export async function signOut(token: string) {
    await Session.deleteOne({ tokenHash: sha256(token) });
}

export async function requestPasswordReset(emailInput: string) {
    const email = emailInput.toLowerCase();
    const user = await User.findOne({ email });

    if (!user || !user.emailVerified) {
        return { email };
    }

    await issueCode(user._id, email, "reset-password");
    return { email };
}

export async function resetPassword(emailInput: string, code: string, password: string) {
    const user = await User.findOne({ email: emailInput.toLowerCase() });

    if (!user) {
        throw new ApiError(400, "This code is no longer active. Ask for a new one.");
    }

    await useCode(user._id, "reset-password", code);

    await User.updateOne(
        { _id: user._id },
        {
            passwordHash: await hashPassword(password),
            failedLogins: 0,
            lockedUntil: null
        }
    );

    await Session.deleteMany({ userId: user._id });

    return { email: user.email };
}

export async function createAccount(input: NewAccountInput & { role: UserRole }) {
    const email = input.email.toLowerCase();
    const username = input.username.toLowerCase();

    const taken = await User.exists({ $or: [{ email }, { username }] });

    if (taken) {
        throw new ApiError(409, "That email or username is already in use.");
    }

    const user = await User.create({
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        username,
        email,
        passwordHash: await hashPassword(input.password),
        role: input.role,
        emailVerified: true
    });

    return toPublicUser(user);
}

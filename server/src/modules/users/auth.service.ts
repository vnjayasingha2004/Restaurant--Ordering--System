import { randomBytes } from "node:crypto";

import { Types, isValidObjectId } from "mongoose";

import { ApiError } from "../../utils/ApiError";
import { countOpenDeliveries } from "../orders/orderDelivery.service";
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
const WRONG_SIGN_IN =
    "Check your email or username and password. Five wrong tries lock an account for 15 minutes.";
const SHORT_SESSION_MS = 12 * 60 * 60 * 1000;
const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const UNVERIFIED_MS = 24 * 60 * 60 * 1000;

export interface PublicUser {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    phone: string;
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

export interface TeamMember extends PublicUser {
    isActive: boolean;
}

interface UserLike {
    _id: Types.ObjectId;
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    phone: string;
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
        phone: user.phone,
        role: user.role
    };
}

async function createUser(details: Record<string, unknown>) {
    try {
        return await User.create(details);
    } catch (error) {
        if ((error as { code?: number }).code === 11000) {
            throw new ApiError(409, "That email or username is already in use.");
        }

        throw error;
    }
}

async function openSession(user: UserLike, remember: boolean) {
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

async function claimLoginAttempt(userId: Types.ObjectId) {
    const now = new Date();
    const attempts = { $add: ["$failedLogins", 1] };

    return User.findOneAndUpdate(
        {
            _id: userId,
            $or: [
                { lockedUntil: null },
                { lockedUntil: { $lte: now } }
            ]
        },
        [{
            $set: {
                failedLogins: {
                    $cond: [{ $gte: [attempts, MAX_FAILED_LOGINS] }, 0, attempts]
                },
                lockedUntil: {
                    $cond: [
                        { $gte: [attempts, MAX_FAILED_LOGINS] },
                        new Date(now.getTime() + LOCK_MS),
                        null
                    ]
                }
            }
        }],
        { updatePipeline: true, returnDocument: "after" }
    ).select("+passwordHash");
}

function makeUsername(firstName: string) {
    const start = firstName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20) || "guest";

    return `${start}_${randomBytes(4).toString("hex")}`;
}

export async function registerCustomer(
    input: Omit<NewAccountInput, "username"> & { username?: string }
) {
    const email = input.email.toLowerCase();
    const username = input.username?.toLowerCase() ?? makeUsername(input.firstName);

    await User.deleteMany({
        role: "customer",
        emailVerified: false,
        createdAt: { $lt: new Date(Date.now() - UNVERIFIED_MS) },
        $or: [{ email }, { username }]
    });

    const taken = await User.exists({ $or: [{ email }, { username }] });

    if (taken) {
        throw new ApiError(
            409,
            input.username
                ? "That email or username is already in use."
                : "That email already has an account. Sign in, or reset your password."
        );
    }

    const user = await createUser({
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

    if (!user.isActive) {
        throw new ApiError(403, "This account is turned off. Please ask a manager.");
    }

    return openSession(user, false);
}

export async function signIn(identifier: string, password: string, remember: boolean) {
    const name = identifier.trim().toLowerCase();
    const account = await User.findOne({
        $or: [{ email: name }, { username: name }]
    }).select("_id");

    if (!account) {
        dummyHash ??= hashPassword("not a real password");
        await checkPassword(password, await dummyHash);

        throw new ApiError(401, WRONG_SIGN_IN);
    }

    const user = await claimLoginAttempt(account._id);

    if (!user) {
        throw new ApiError(429, "Too many wrong tries. Wait 15 minutes, or reset your password to get in now.");
    }

    const correct = await checkPassword(password, user.passwordHash);

    if (!correct) {
        throw new ApiError(401, WRONG_SIGN_IN);
    }

    await User.updateOne(
        { _id: user._id },
        { failedLogins: 0, lockedUntil: null }
    );

    if (!user.isActive) {
        throw new ApiError(403, "This account is turned off. Please ask a manager.");
    }

    if (!user.emailVerified) {
        throw new ApiError(403, "Verify your email to finish setting up your account.");
    }

    return openSession(user, remember);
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

    if (!user || !user.isActive) {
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

    return { id: user._id.toString(), email: user.email };
}

export async function createAccount(input: NewAccountInput & { role: UserRole }) {
    const email = input.email.toLowerCase();
    const username = input.username.toLowerCase();

    const taken = await User.exists({ $or: [{ email }, { username }] });

    if (taken) {
        throw new ApiError(409, "That email or username is already in use.");
    }

    const user = await createUser({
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

function toTeamMember(user: UserLike & { isActive: boolean }): TeamMember {
    return {
        ...toPublicUser(user),
        isActive: user.isActive
    };
}

export async function getTeam() {
    const team = await User.find({ role: { $ne: "customer" } })
        .sort({ role: 1, firstName: 1 });

    return team.map(toTeamMember);
}

export async function setAccountActive(accountId: string, isActive: boolean, changedBy: string) {
    if (!isValidObjectId(accountId)) {
        throw new ApiError(400, "Invalid account ID");
    }

    if (accountId === changedBy) {
        throw new ApiError(409, "You can't turn off your own account.");
    }

    if (!isActive && await countOpenDeliveries(accountId) > 0) {
        throw new ApiError(
            409,
            "This rider still has a delivery. Give it to another rider on the kitchen screen first."
        );
    }

    const user = await User.findOneAndUpdate(
        { _id: accountId, role: { $ne: "customer" } },
        { isActive },
        { returnDocument: "after" }
    );

    if (!user) {
        throw new ApiError(404, "Account not found");
    }

    if (!isActive) {
        await Session.deleteMany({ userId: user._id });
    }

    return toTeamMember(user);
}

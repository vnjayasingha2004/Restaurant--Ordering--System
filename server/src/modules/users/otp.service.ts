import { createHmac, randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { ApiError } from "../../utils/ApiError";
import { AuthCode, CodeCount, CodePurpose } from "./authCode.model";
import { CODE_MINUTES, isMailReady, sendCodeEmail } from "./email";
import { newCode } from "./password";

const MAX_TRIES = 5;
const MAX_CODES_A_DAY = 10;
const COOLDOWN = 60_000;
const INACTIVE = "This code is no longer active. Ask for a new one.";

const devSecret = randomBytes(32).toString("hex");

function getSecret() {
    if (process.env.OTP_SECRET || process.env.NODE_ENV === "production") {
        return process.env.OTP_SECRET;
    }
    return devSecret;
}

function digest(userId: Types.ObjectId, purpose: CodePurpose, nonce: string, code: string) {
    const secret = getSecret();
    if (!secret || !/^[0-9a-f]{64}$/i.test(secret)) {
        throw new ApiError(503, "Email verification is not configured.");
    }
    return createHmac("sha256", Buffer.from(secret, "hex"))
        .update([userId.toString(), purpose, nonce, code].join(":"))
        .digest("hex");
}

// Counted apart from the code itself, because a code is deleted after ten minutes.
async function countCode(userId: Types.ObjectId, purpose: CodePurpose, now: number) {
    const today = { userId, purpose, day: new Date(now).toISOString().slice(0, 10) };
    const addOne = () => CodeCount.updateOne(
        { ...today, count: { $lt: MAX_CODES_A_DAY } },
        {
            $inc: { count: 1 },
            $setOnInsert: { expiresAt: new Date(now + 48 * 60 * 60_000) }
        },
        { upsert: true }
    );
    const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

    // The first clash can be two first requests at once. A second clash means the limit is reached.
    try {
        await addOne().catch(error => {
            if (isDuplicate(error)) return addOne();
            throw error;
        });
    } catch (error) {
        if (isDuplicate(error)) {
            throw new ApiError(429, "Too many codes today. Try again tomorrow, or call us.");
        }
        throw error;
    }

    return () => CodeCount.updateOne(today, { $inc: { count: -1 } });
}

export async function issueCode(userId: Types.ObjectId, email: string, purpose: CodePurpose) {
    const now = Date.now();
    const code = newCode();
    const nonce = randomBytes(16).toString("hex");
    const codeHash = digest(userId, purpose, nonce, code);

    const uncount = await countCode(userId, purpose, now);

    // Only one sender can claim the slot. A second upsert hits the compound unique index.
    try {
        await AuthCode.updateOne({
            userId, purpose,
            $or: [
                { sentAt: { $lte: new Date(now - COOLDOWN) } },
                { sentAt: { $exists: false } }
            ]
        }, {
            $set: {
                nonce, codeHash, tries: 0, sentAt: new Date(now),
                expiresAt: new Date(now + CODE_MINUTES * 60_000)
            }
        }, { upsert: true });
    } catch (error) {
        if ((error as { code?: number }).code === 11000) {
            await uncount();
            throw new ApiError(429, "Wait one minute between code requests.");
        }
        throw error;
    }

    if (!isMailReady() && process.env.NODE_ENV !== "production") {
        console.log(`[auth] ${purpose} code for ${email}: ${code}`);
        return;
    }

    try {
        await sendCodeEmail(email, purpose, code);
    } catch {
        // Keep the cooldown. Never invalidate a replacement that a later request sent.
        await AuthCode.updateOne({ userId, purpose, nonce }, { $set: { tries: MAX_TRIES } });
        console.warn("[auth] SMTP delivery failed. Check the mail configuration.");
        throw new ApiError(503, "Email could not be sent. Try again after one minute.");
    }
}

export async function useCode(userId: Types.ObjectId, purpose: CodePurpose, code: string) {
    const record = await AuthCode.findOne({ userId, purpose }).select("nonce").lean();
    if (!record?.nonce) throw new ApiError(400, INACTIVE);

    const codeHash = digest(userId, purpose, record.nonce, code);
    const slot = {
        userId, purpose, nonce: record.nonce,
        tries: { $lt: MAX_TRIES },
        expiresAt: { $gt: new Date() }
    };

    // Matching and consuming are one database action, including for simultaneous requests.
    const accepted = await AuthCode.findOneAndDelete({ ...slot, codeHash });
    if (accepted) return;

    const attempt = await AuthCode.findOneAndUpdate(
        { ...slot, codeHash: { $ne: codeHash } },
        { $inc: { tries: 1 } },
        { returnDocument: "after" }
    );
    if (!attempt) throw new ApiError(400, INACTIVE);
    throw new ApiError(400, attempt.tries >= MAX_TRIES
        ? "Too many wrong codes. Ask for a new one."
        : "That code is not right. Try again.");
}

import mongoose, { Schema } from "mongoose";

export const CODE_PURPOSES = ["verify-email", "reset-password"] as const;

export type CodePurpose = typeof CODE_PURPOSES[number];

const authCodeSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    purpose: {
        type: String,
        enum: CODE_PURPOSES,
        required: true
    },

    nonce: { type: String, required: true },
    sentAt: { type: Date, required: true },

    codeHash: {
        type: String,
        required: true
    },

    tries: {
        type: Number,
        default: 0
    },

    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }
}, {
    timestamps: true
});

authCodeSchema.index({ userId: 1, purpose: 1 }, { unique: true });

const codeCountSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    purpose: {
        type: String,
        enum: CODE_PURPOSES,
        required: true
    },

    day: { type: String, required: true },
    count: { type: Number, default: 0 },

    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }
});

codeCountSchema.index({ userId: 1, purpose: 1, day: 1 }, { unique: true });

export const CodeCount = mongoose.model("CodeCount", codeCountSchema);

export const AuthCode = mongoose.model("AuthCode", authCodeSchema);

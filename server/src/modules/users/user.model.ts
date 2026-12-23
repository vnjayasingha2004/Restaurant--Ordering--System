import mongoose, { Schema } from "mongoose";

export const USER_ROLES = ["customer", "staff", "admin", "courier"] as const;

export type UserRole = typeof USER_ROLES[number];

const userSchema = new Schema({
    firstName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    lastName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 32
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },

    phone: {
        type: String,
        trim: true,
        maxlength: 25,
        default: ""
    },

    passwordHash: {
        type: String,
        required: true,
        select: false
    },

    role: {
        type: String,
        enum: USER_ROLES,
        default: "customer"
    },

    emailVerified: {
        type: Boolean,
        default: false
    },

    isActive: {
        type: Boolean,
        default: true
    },

    failedLogins: {
        type: Number,
        default: 0
    },

    lockedUntil: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

export const User = mongoose.model("User", userSchema);

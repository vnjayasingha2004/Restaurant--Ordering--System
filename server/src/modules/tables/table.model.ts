
import mongoose, { Schema } from "mongoose";

const bookingLockSchema = new Schema({
    reservationId: {
        type: Schema.Types.ObjectId,
        required: true
    },
    startTime: {
        type: Date,
        required: true
    },
    blockedUntil: {
        type: Date,
        required: true
    }
}, {
    _id: false
});

const diningTableSchema = new Schema({
    tableNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    capacity: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isInteger
    },

    isActive: {
        type: Boolean,
        default: true
    },

    operationalStatus: {
        type: String,
        enum: [
            "available",
            "occupied",
            "cleaning",
            "maintenance"
        ],
        default: "available"
    },

    bookingLocks: {
        type: [bookingLockSchema],
        default: []
    }

}, {
    timestamps: true
});

diningTableSchema.index({
    capacity: 1,
    isActive: 1
});

export const DiningTable =
    mongoose.models.DiningTable ||
    mongoose.model("DiningTable", diningTableSchema);


import mongoose, { Schema } from "mongoose";

const reservationSchema = new Schema({
    customerId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: function (this: { guestName?: string }) {
            return !this.guestName;
        }
    },

    guestName: {
        type: String,
        trim: true,
        maxlength: 100,
        default: ""
    },

    guestPhone: {
        type: String,
        trim: true,
        maxlength: 25,
        default: ""
    },

    bookedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    tableId: {
        type: Schema.Types.ObjectId,
        ref: "DiningTable",
        required: true
    },

    startTime: {
        type: Date,
        required: true
    },

    endTime: {
        type: Date,
        required: true
    },

    durationMinutes: {
        type: Number,
        enum: [60, 90, 120, 180, 240],
        required: true
    },

    guestCount: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isInteger
    },

    status: {
        type: String,
        enum: [
            "confirmed",
            "seated",
            "completed",
            "cancelled",
            "no_show"
        ],
        default: "confirmed"
    },

    notes: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ""
    },

    cellarPick: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
    }
}, {
    timestamps: true
});

reservationSchema.index({
    tableId: 1,
    status: 1,
    startTime: 1,
    endTime: 1
});

reservationSchema.index({
    startTime: 1
});

reservationSchema.index({
    customerId: 1,
    startTime: -1
});

export const Reservation =
    mongoose.models.Reservation ||
    mongoose.model("Reservation", reservationSchema);

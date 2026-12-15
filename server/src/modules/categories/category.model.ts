
import mongoose, { Schema } from "mongoose";

const categorySchema = new Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    description: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ""
    },

    imageUrl: {
        type: String,
        default: ""
    },

    sortOrder: {
        type: Number,
        default: 0,
        min: 0
    },

    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

export const Category =
    mongoose.models.Category ||
    mongoose.model("Category", categorySchema);

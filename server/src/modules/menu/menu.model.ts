
import mongoose, { Schema } from "mongoose";

const menuOptionSchema = new Schema({
    id: {
        type: String,
        required: true,
        trim: true
    },

    name: {
        type: String,
        required: true,
        trim: true
    },

    priceDelta: {
        type: Number,
        required: true,
        validate: Number.isSafeInteger
    },

    isAvailable: {
        type: Boolean,
        default: true
    }
}, {
    _id: false
});

const optionGroupSchema = new Schema({
    id: {
        type: String,
        required: true,
        trim: true
    },

    name: {
        type: String,
        required: true,
        trim: true
    },

    minSelect: {
        type: Number,
        min: 0,
        default: 0
    },

    maxSelect: {
        type: Number,
        min: 0,
        required: true
    },

    options: {
        type: [menuOptionSchema],
        default: []
    }
}, {
    _id: false
});

const menuItemSchema = new Schema({
    itemId: {
        type: String,
        required: true,
        unique: true,
        immutable: true,
        trim: true
    },

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },

    description: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: ""
    },

    categoryId: {
        type: Schema.Types.ObjectId,
        ref: "Category",
        required: true
    },

    price: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isSafeInteger
    },

    imageUrl: {
        type: String,
        default: ""
    },

    mealPeriod: {
        type: String,
        enum: [
            "breakfast",
            "lunch",
            "dinner",
            "all_day"
        ],
        required: true
    },

    spiceLevel: {
        type: String,
        enum: [
    "none",
    "mild",
    "medium",
    "hot",
    "extra_hot"
],
        default: "medium"
    },

    dietaryTags: {
        type: [{
            type: String,
            enum: [
                "vegetarian",
                "vegan",
                "gluten_free",
                "dairy_free"
            ]
        }],
        default: []
    },

    allergens: {
        type: [{
            type: String,
            enum: [
                "peanuts",
                "tree_nuts",
                "dairy",
                "eggs",
                "fish",
                "shellfish",
                "soy",
                "wheat",
                "sesame"
            ]
        }],
        default: []
    },

    preparationTimeMinutes: {
        type: Number,
        min: 1,
        max: 240,
        default: 15
    },

    optionGroups: {
        type: [optionGroupSchema],
        default: []
    },

    isFeatured: {
        type: Boolean,
        default: false
    },

    isHouseFavorite: {
    type: Boolean,
    default: false
},

    isAvailable: {
        type: Boolean,
        default: true
    },

    isActive: {
        type: Boolean,
        default: true
    },

    sortOrder: {
        type: Number,
        default: 0,
        min: 0
    }
}, {
    timestamps: true
});

menuItemSchema.index({
    categoryId: 1,
    mealPeriod: 1,
    isActive: 1,
    sortOrder: 1
});

menuItemSchema.index({
    name: "text",
    description: "text"
});

export const MenuItem =
    mongoose.models.MenuItem ||
    mongoose.model("MenuItem", menuItemSchema);

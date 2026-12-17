import { z } from "zod";

const objectId = z.string().regex(
    /^[0-9a-fA-F]{24}$/,
    "Invalid category ID"
);

const optionSchema = z.object({
    id: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(80),
    priceDelta: z.number().int(),
    isAvailable: z.boolean().optional()
});

const optionGroupSchema = z.object({
    id: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(80),
    minSelect: z.number().int().min(0).optional(),
    maxSelect: z.number().int().min(0),
    options: z.array(optionSchema).max(20)
});

const menuItemFields = {
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000).optional(),
    categoryId: objectId,
    price: z.number().int().min(1),
    imageUrl: z.string().trim().max(500).optional(),

    mealPeriod: z.enum([
        "breakfast",
        "lunch",
        "dinner",
        "all_day"
    ]),

    spiceLevel: z.enum([
        "none",
        "mild",
        "medium",
        "hot",
        "extra_hot"
    ]).optional(),

    dietaryTags: z.array(z.enum([
        "vegetarian",
        "vegan",
        "gluten_free",
        "dairy_free"
    ])).optional(),

    allergens: z.array(z.enum([
        "peanuts",
        "tree_nuts",
        "dairy",
        "eggs",
        "fish",
        "shellfish",
        "soy",
        "wheat",
        "sesame"
    ])).optional(),

    preparationTimeMinutes: z.number().int().min(1).max(240).optional(),
    optionGroups: z.array(optionGroupSchema).max(10).optional(),
    isFeatured: z.boolean().optional(),
    isHouseFavorite: z.boolean().optional(),
    isAvailable: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
};

export const createMenuItemSchema = z.object(menuItemFields).strict();

export const updateMenuItemSchema = z.object(menuItemFields)
    .partial()
    .strict()
    .refine(
        (value) => Object.keys(value).length > 0,
        "Nothing to update"
    );

export const menuItemAvailabilitySchema = z.object({
    isAvailable: z.boolean()
}).strict();

export type CreateMenuItemBody = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemBody = z.infer<typeof updateMenuItemSchema>;

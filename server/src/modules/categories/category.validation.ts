import { z } from "zod";

const categoryFields = {
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(500).optional(),
    imageUrl: z.string().trim().max(500).optional(),
    sortOrder: z.number().int().min(0).optional()
};

export const createCategorySchema = z.object(categoryFields).strict();

export const updateCategorySchema = z.object({
    ...categoryFields,
    isActive: z.boolean().optional()
})
    .partial()
    .strict()
    .refine(
        (value) => Object.keys(value).length > 0,
        "Nothing to update"
    );

export type CreateCategoryBody = z.infer<typeof createCategorySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategorySchema>;

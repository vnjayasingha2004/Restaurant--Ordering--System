import { z } from "zod";

export const createTableSchema = z.object({
    tableNumber: z.string().trim().min(1).max(20),
    capacity: z.number().int().min(1).max(50)
}).strict();

export const updateTableSchema = z.object({
    tableNumber: z.string().trim().min(1).max(20).optional(),
    capacity: z.number().int().min(1).max(50).optional(),
    isActive: z.boolean().optional()
})
    .strict()
    .refine(
        (value) => Object.keys(value).length > 0,
        "Nothing to update"
    );

export const tableMaintenanceSchema = z.object({
    underMaintenance: z.boolean()
}).strict();

export type CreateTableBody = z.infer<typeof createTableSchema>;
export type UpdateTableBody = z.infer<typeof updateTableSchema>;

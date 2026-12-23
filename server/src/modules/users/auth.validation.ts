import { z } from "zod";

import { USER_ROLES } from "./user.model";

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const newPassword = z
    .string()
    .min(8, "Use at least 8 characters")
    .max(128, "Use 128 characters or fewer")
    .regex(/[a-z]/, "Add a small letter to the password")
    .regex(/[A-Z]/, "Add a capital letter to the password")
    .regex(/[0-9]/, "Add a number to the password")
    .regex(/[^A-Za-z0-9\s]/, "Add a special character to the password");

const code = z.string().trim().regex(/^\d{6}$/, "Enter the six-digit code");

const name = z.string().trim().min(1, "Required").max(80);

const phone = z
    .string()
    .trim()
    .max(25)
    .regex(/^\+?[\d ()-]+$/, "Enter a phone number, like 077 123 4567")
    .refine((value) => {
        const digits = value.replace(/\D/g, "").length;

        return digits >= 7 && digits <= 15;
    }, "Use 7 to 15 digits");

const username = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,32}$/, "Use 3 to 32 letters, digits or underscores");

export const registerSchema = z.object({
    firstName: name,
    lastName: name,
    phone,
    username: username.optional(),
    email,
    password: newPassword
});

export const signInSchema = z.object({
    identifier: z.string().trim().min(1, "Required").max(254),
    password: z.string().min(1, "Required").max(128),
    remember: z.boolean().optional().default(false)
});

export const emailOnlySchema = z.object({
    email
});

export const verifySchema = z.object({
    email,
    code
});

export const resetSchema = z.object({
    email,
    code,
    password: newPassword
});

export const accountSchema = registerSchema.extend({
    username,
    role: z.enum(USER_ROLES)
});

export const accountStatusSchema = z.object({
    isActive: z.boolean()
});

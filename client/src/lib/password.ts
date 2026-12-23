// Ownership: Member 1 (project owner) — UI/UX.
//
// What a new password needs. The server checks the same rule.
export const PASSWORD_PATTERN = "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s]).{8,}";

export const PASSWORD_HINT = "At least 8 characters, with a capital letter, a small letter, a number and a special character";

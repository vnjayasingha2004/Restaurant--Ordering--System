// Generate local secrets only once. Overwriting a secret breaks existing codes or tracking links.
const { randomBytes } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const server = join(__dirname, "..");
const template = readFileSync(join(server, ".env.example"), "utf8");
const env = template.replace(/^(ORDER_TRACKING_SECRET|OTP_SECRET)=(?=\r?$)/gm,
    (_, key) => key + "=" + randomBytes(32).toString("hex"));

try {
    writeFileSync(join(server, ".env"), env, { mode: 0o600, flag: "wx" });
    console.log("Created server/.env. Fill in your database and SMTP settings, then run npm run mail:check.");
} catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.log("Kept your existing server/.env unchanged. Compare it with .env.example for missing settings.");
}

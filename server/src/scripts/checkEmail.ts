import "dotenv/config";
import { checkSmtp, mailConfig } from "../modules/users/email";

async function main() {
    try {
        mailConfig();
    } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
        return;
    }
    try {
        await checkSmtp();
        console.log("SMTP connection and sign-in passed. No email was sent.");
    } catch {
        console.error("SMTP check failed. Check the host, port, TLS and provider credentials.");
        process.exitCode = 1;
    }
}

void main();

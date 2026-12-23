import nodemailer from "nodemailer";
import { z } from "zod";
import type { CodePurpose } from "./authCode.model";

export const CODE_MINUTES = 10;

const settings = z.object({
    SMTP_HOST: z.string().trim().min(1).regex(/^[a-zA-Z0-9.-]+$/),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535),
    SMTP_USER: z.string().min(1),
    SMTP_PASS: z.string().min(1),
    SMTP_FROM: z.string().trim().email(),
    OTP_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/)
});

export function mailConfig() {
    const result = settings.safeParse(process.env);
    if (!result.success) {
        // Report names only. The input can contain SMTP credentials.
        const fields = result.error.issues.map(issue => issue.path[0]);
        throw new Error("Check server/.env settings: " + [...new Set(fields)].join(", "));
    }
    return result.data;
}

export function isMailReady() {
    return settings.safeParse(process.env).success;
}

function createMailer() {
    const config = mailConfig();
    const implicitTLS = config.SMTP_PORT === 465;
    return nodemailer.createTransport({
        host: config.SMTP_HOST,
        port: config.SMTP_PORT,
        secure: implicitTLS,
        requireTLS: !implicitTLS,
        tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
        auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 15000,
        disableFileAccess: true,
        disableUrlAccess: true,
        logger: false,
        debug: false
    });
}

export async function checkSmtp() {
    await createMailer().verify();
}

export async function sendCodeEmail(email: string, purpose: CodePurpose, code: string) {
    const reset = purpose === "reset-password";
    const title = reset ? "Reset your password" : "Verify your email";
    const action = reset ? "reset your Lakeside password" : "verify your Lakeside account";
    const ignore = "If you did not request this code, ignore this email. Never share the code.";
    const explanation = `Use this code to ${action}. It expires in ${CODE_MINUTES} minutes.`;
    const result = await createMailer().sendMail({
        from: { name: "Lakeside Restaurant", address: mailConfig().SMTP_FROM },
        to: { name: "", address: email },
        subject: `Lakeside Restaurant – ${title}`,
        text: `${title}\n\n${explanation}\n\n${code}\n\n${ignore}\n\nLakeside Restaurant`,
        html: `<div style="font:16px/1.6 Arial,sans-serif;color:#18362e;max-width:500px;margin:auto;padding:24px">
            <strong style="color:#ac341f">Lakeside Restaurant</strong>
            <h1 style="font:30px Georgia,serif">${title}</h1>
            <p>${explanation}</p>
            <p style="letter-spacing:6px;font:bold 32px monospace;padding:16px;text-align:center;background:#f6f3e9">${code}</p>
            <p>${ignore}</p></div>`
    });
    if (result.accepted.length !== 1 || result.rejected.length !== 0) {
        throw new Error("SMTP did not accept the recipient");
    }
}

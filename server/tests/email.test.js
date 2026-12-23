const { randomBytes } = require("node:crypto");
jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));
const { createTransport } = require("nodemailer");
const { checkSmtp, mailConfig, sendCodeEmail } = require("../dist/modules/users/email");

const smtp = { verify: jest.fn(), sendMail: jest.fn() };

beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(process.env, {
        OTP_SECRET: randomBytes(32).toString("hex"),
        SMTP_HOST: "mail.example.test",
        SMTP_PORT: "465",
        SMTP_USER: "sender@example.test",
        SMTP_PASS: randomBytes(18).toString("hex"),
        SMTP_FROM: "sender@example.test"
    });
    createTransport.mockReturnValue(smtp);
});

test("SMTP check uses implicit TLS on 465 and never sends a message", async () => {
    await checkSmtp();
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
        secure: true, requireTLS: false, port: 465,
        tls: { minVersion: "TLSv1.2", rejectUnauthorized: true }
    }));
    expect(smtp.verify).toHaveBeenCalledTimes(1);
    expect(smtp.sendMail).not.toHaveBeenCalled();
});

test("Missing settings fail before connecting, with field names only", () => {
    process.env.OTP_SECRET = "invalid";
    process.env.SMTP_FROM = "";
    expect(mailConfig).toThrow("Check server/.env settings: SMTP_FROM, OTP_SECRET");
    expect(createTransport).not.toHaveBeenCalled();
});

test("The sender rejects a failed delivery even when SMTP returned a result", async () => {
    smtp.sendMail.mockResolvedValueOnce({ accepted: [], rejected: ["customer@example.test"] });
    await expect(sendCodeEmail("customer@example.test", "verify-email", "000123"))
        .rejects.toThrow("SMTP did not accept the recipient");
});

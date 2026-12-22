require("dotenv").config();

const mongoose = require("mongoose");
const request = require("supertest");

// The real email formatter runs. Only the SMTP transport is replaced in this suite.
jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));
const nodemailer = require("nodemailer");
const inbox = [];
const sendMail = jest.fn(async message => {
    inbox.push(message);
    return { accepted: [message.to.address], rejected: [] };
});
nodemailer.createTransport.mockReturnValue({ sendMail });
const { randomBytes } = require("node:crypto");

function deliveredCode(person, purpose = "Verify your email") {
    const message = inbox.findLast(m => m.to.address === person.email && m.subject.includes(purpose));
    if (!message) throw new Error("Expected a message in the test inbox");
    return message.text.match(/\b[0-9]{6}\b/)[0];
}

async function resetCode(person) {
    for (let n = 0; n < 100; n++) {
        if (inbox.some(m => m.to.address === person.email && m.subject.includes("Reset"))) {
            return deliveredCode(person, "Reset");
        }
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error("No password reset message arrived");
}

const app = require("../dist/app").default;
const { User } = require("../dist/modules/users/user.model");
const { Session } = require("../dist/modules/users/session.model");
const { AuthCode } = require("../dist/modules/users/authCode.model");
const { createAccount } = require("../dist/modules/users/auth.service");

jest.setTimeout(30000);

const DOMAIN = randomBytes(8).toString("hex") + ".auth-test.example";
const PASSWORD = "a long practice password";
const NEW_PASSWORD = "another long practice password";

let counter = 0;

function newPerson() {
    counter += 1;

    const stamp = `${Date.now().toString(36)}${counter}`;

    return {
        firstName: "Amaya",
        lastName: "Perera",
        phone: "+94 77 123 4567",
        username: `amaya_${stamp}`,
        email: `amaya.${stamp}@${DOMAIN}`,
        password: PASSWORD
    };
}

async function registerAndVerify(person) {
    const registered = await request(app)
        .post("/api/auth/register")
        .send(person);

    expect(registered.status).toBe(201);

    const verified = await request(app)
        .post("/api/auth/verify")
        .send({ email: person.email, code: deliveredCode(person) });

    expect(verified.status).toBe(200);
}

async function signedInAgent(identifier, password) {
    const agent = request.agent(app);
    const response = await agent
        .post("/api/auth/login")
        .send({ identifier, password });

    expect(response.status).toBe(200);

    return agent;
}

describe("Auth Integration Tests", () => {

    beforeAll(async () => {
        Object.assign(process.env, {
            OTP_SECRET: randomBytes(32).toString("hex"),
            SMTP_HOST: "smtp.example.test", SMTP_PORT: "587",
            SMTP_USER: "mail", SMTP_PASS: "test-value", SMTP_FROM: "auth@example.test",
            AUTH_SHOW_CODES: "true" // Even a legacy configuration must not expose the code.
        });

        const uri = process.env.MONGODB_TEST_URI;

        if (!uri) {
            throw new Error("MONGODB_TEST_URI is missing");
        }

        const databaseName = new URL(uri).pathname
            .replace(/^\/+/, "")
            .split("/")[0];

        if (databaseName !== "restaurant_ordering_test") {
            throw new Error(
                "Tests can only run against restaurant_ordering_test"
            );
        }

        await mongoose.connect(uri);

        await Promise.all([
            User.init(),
            Session.init(),
            AuthCode.init()
        ]);
    });

    afterAll(async () => {
        if (mongoose.connection.readyState === 1) {
            const users = await User.find({
                email: { $regex: `@${DOMAIN.replace(".", "\\.")}$` }
            }).select("_id");

            const ids = users.map(user => user._id);

            await Session.deleteMany({ userId: { $in: ids } });
            await AuthCode.deleteMany({ userId: { $in: ids } });
            await User.deleteMany({ _id: { $in: ids } });
        }

        delete process.env.AUTH_SHOW_CODES;

        await mongoose.disconnect();
    });

    test("Registers a customer, verifies the email and signs in", async () => {
        const person = newPerson();

        const registered = await request(app)
            .post("/api/auth/register")
            .send(person);

        expect(registered.status).toBe(201);
        expect(registered.body.data).toEqual({ email: person.email });
        expect(deliveredCode(person)).toMatch(/^\d{6}$/);

        const early = await request(app)
            .post("/api/auth/login")
            .send({ identifier: person.email, password: PASSWORD });

        expect(early.status).toBe(403);

        const wrongCode = deliveredCode(person) === "000000" ? "111111" : "000000";

        const wrong = await request(app)
            .post("/api/auth/verify")
            .send({ email: person.email, code: wrongCode });

        expect(wrong.status).toBe(400);

        const verified = await request(app)
            .post("/api/auth/verify")
            .send({ email: person.email, code: deliveredCode(person) });

        expect(verified.status).toBe(200);

        const agent = request.agent(app);
        const login = await agent
            .post("/api/auth/login")
            .send({ identifier: person.username, password: PASSWORD });

        expect(login.status).toBe(200);
        expect(login.body.data.role).toBe("customer");

        const cookie = login.headers["set-cookie"][0];

        expect(cookie).toMatch(/^lakeside_session=/);
        expect(cookie).toMatch(/HttpOnly/i);
        expect(cookie).toMatch(/SameSite=Lax/i);

        const me = await agent.get("/api/auth/me");

        expect(me.status).toBe(200);
        expect(me.body.data.email).toBe(person.email);
        expect(me.body.data).not.toHaveProperty("passwordHash");

        const saved = await User.findOne({ email: person.email }).select("+passwordHash");

        expect(saved.passwordHash).toMatch(/^scrypt\$/);
        expect(saved.passwordHash).not.toContain(PASSWORD);
    });

    test("Guards routes by role once signed in", async () => {
        const person = newPerson();

        await registerAndVerify(person);

        const agent = await signedInAgent(person.email, PASSWORD);

        const mine = await agent.get("/api/reservations/my");

        expect(mine.status).toBe(200);

        const staffOnly = await agent.get("/api/reservations");

        expect(staffOnly.status).toBe(403);

        const anonymous = await request(app).get("/api/reservations/my");

        expect(anonymous.status).toBe(401);
    });

    test("Rejects a second account with the same email or username", async () => {
        const person = newPerson();

        await registerAndVerify(person);

        const again = await request(app)
            .post("/api/auth/register")
            .send({ ...person, email: `other.${person.email}` });

        expect(again.status).toBe(409);
    });

    test("Rejects short passwords and bad usernames", async () => {
        const person = newPerson();

        const short = await request(app)
            .post("/api/auth/register")
            .send({ ...person, password: "short" });

        expect(short.status).toBe(400);

        const badName = await request(app)
            .post("/api/auth/register")
            .send({ ...person, username: "no spaces allowed" });

        expect(badName.status).toBe(400);
    });

    test("Locks the account after five wrong passwords", async () => {
        const person = newPerson();

        await registerAndVerify(person);

        for (let attempt = 0; attempt < 5; attempt += 1) {
            const wrong = await request(app)
                .post("/api/auth/login")
                .send({ identifier: person.email, password: "not the right password" });

            expect(wrong.status).toBe(401);
        }

        const locked = await request(app)
            .post("/api/auth/login")
            .send({ identifier: person.email, password: PASSWORD });

        expect(locked.status).toBe(429);
    });

    test("Gives the same answer for unknown accounts", async () => {
        const unknown = await request(app)
            .post("/api/auth/login")
            .send({ identifier: `nobody@${DOMAIN}`, password: PASSWORD });

        expect(unknown.status).toBe(401);
        expect(unknown.body.message).toBe("Check your email or username and password.");

        const forgot = await request(app)
            .post("/api/auth/forgot")
            .send({ email: `nobody@${DOMAIN}` });

        expect(forgot.status).toBe(200);
        expect(forgot.body.data).toEqual({ email: `nobody@${DOMAIN}` });
    });

    test("Resets a password and signs out old sessions", async () => {
        const person = newPerson();

        await registerAndVerify(person);

        const agent = await signedInAgent(person.email, PASSWORD);

        const forgot = await request(app)
            .post("/api/auth/forgot")
            .send({ email: person.email });

        expect(forgot.status).toBe(200);

        const reset = await request(app)
            .post("/api/auth/reset")
            .send({
                email: person.email,
                code: await resetCode(person),
                password: NEW_PASSWORD
            });

        expect(reset.status).toBe(200);

        const oldSession = await agent.get("/api/auth/me");

        expect(oldSession.status).toBe(200);
        expect(oldSession.body.data).toBeNull();

        const oldPassword = await request(app)
            .post("/api/auth/login")
            .send({ identifier: person.email, password: PASSWORD });

        expect(oldPassword.status).toBe(401);

        await signedInAgent(person.email, NEW_PASSWORD);
    });

    test("Waits a minute before sending another code", async () => {
        const person = newPerson();

        const registered = await request(app)
            .post("/api/auth/register")
            .send(person);

        expect(registered.status).toBe(201);

        const resend = await request(app)
            .post("/api/auth/resend")
            .send({ email: person.email });

        expect(resend.status).toBe(429);
    });

    test("Signs out", async () => {
        const person = newPerson();

        await registerAndVerify(person);

        const agent = await signedInAgent(person.email, PASSWORD);

        const out = await agent.post("/api/auth/logout");

        expect(out.status).toBe(200);

        const me = await agent.get("/api/auth/me");

        expect(me.status).toBe(200);
        expect(me.body.data).toBeNull();
    });

    test("Blocks writes from another site", async () => {
        const blocked = await request(app)
            .post("/api/auth/login")
            .set("Origin", "https://another-site.example")
            .send({ identifier: "anyone", password: PASSWORD });

        expect(blocked.status).toBe(403);
    });

    test("Lets only an admin create staff accounts", async () => {
        const admin = newPerson();

        await createAccount({ ...admin, role: "admin" });

        const adminAgent = await signedInAgent(admin.email, PASSWORD);
        const staff = newPerson();

        const created = await adminAgent
            .post("/api/auth/accounts")
            .send({ ...staff, role: "staff" });

        expect(created.status).toBe(201);
        expect(created.body.data.role).toBe("staff");

        const customer = newPerson();

        await registerAndVerify(customer);

        const customerAgent = await signedInAgent(customer.email, PASSWORD);

        const refused = await customerAgent
            .post("/api/auth/accounts")
            .send({ ...newPerson(), role: "admin" });

        expect(refused.status).toBe(403);
    });

    test("Delivers to one recipient, uses TLS and never returns the verification code", async () => {
        const person = newPerson();
        const response = await request(app).post("/api/auth/register").send(person).expect(201);
        const message = inbox.find(m => m.to.address === person.email);
        const code = deliveredCode(person);
        expect(message.from.address).toBe("auth@example.test");
        expect(message.subject).not.toContain(code);
        expect(message.html).toContain(code);
        expect(message.text).toContain("10 minutes");
        expect(response.body.data).toEqual({ email: person.email });
        expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({
            secure: false, requireTLS: true, port: 587, debug: false
        }));
        const user = await User.findOne({ email: person.email });
        const record = await AuthCode.findOne({ userId: user._id });
        const { createHash } = require("node:crypto");
        expect(record.codeHash).not.toBe(createHash("sha256").update(code).digest("hex"));
        expect(record.codeHash).toHaveLength(64);
    });

    test("Only one concurrent resend can replace a code, and only the replacement verifies", async () => {
        const person = newPerson();
        await request(app).post("/api/auth/register").send(person).expect(201);
        const old = deliveredCode(person);
        const user = await User.findOne({ email: person.email });
        await AuthCode.updateOne({ userId: user._id }, { sentAt: new Date(Date.now() - 61000) });
        const results = await Promise.all([1, 2].map(() =>
            request(app).post("/api/auth/resend").send({ email: person.email })));
        expect(results.map(r => r.status).sort()).toEqual([200, 429]);
        expect(inbox.filter(m => m.to.address === person.email)).toHaveLength(2);
        const code = deliveredCode(person);
        if (old !== code) {
            await request(app).post("/api/auth/verify").send({ email: person.email, code: old }).expect(400);
        }
        const confirmations = await Promise.all([1, 2].map(() =>
            request(app).post("/api/auth/verify").send({ email: person.email, code })));
        expect(confirmations.map(r => r.status).sort()).toEqual([200, 400]);
    });

    test("Refuses expired codes before database cleanup", async () => {
        const person = newPerson();
        await request(app).post("/api/auth/register").send(person).expect(201);
        const user = await User.findOne({ email: person.email });
        await AuthCode.updateOne({ userId: user._id }, { expiresAt: new Date(Date.now() - 1000) });
        await request(app).post("/api/auth/verify")
            .send({ email: person.email, code: deliveredCode(person) }).expect(400);
    });

    test("Five failed guesses disable the code, even if the next guess is right", async () => {
        const person = newPerson();
        await request(app).post("/api/auth/register").send(person).expect(201);
        const code = deliveredCode(person);
        const wrong = code === "123456" ? "234567" : "123456";
        for (let attempt = 0; attempt < 5; attempt++) {
            await request(app).post("/api/auth/verify")
                .send({ email: person.email, code: wrong }).expect(400);
        }
        await request(app).post("/api/auth/verify").send({ email: person.email, code }).expect(400);
    });

    test("An SMTP error leaves the account pending, supports retry and hides provider errors", async () => {
        const person = newPerson();
        const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
        sendMail.mockRejectedValueOnce(new Error("private SMTP diagnostic"));
        try {
            const result = await request(app).post("/api/auth/register").send(person).expect(503);
            expect(JSON.stringify([result.body, warning.mock.calls])).not.toContain("private SMTP diagnostic");
            const user = await User.findOne({ email: person.email });
            expect(user.emailVerified).toBe(false);
            const slot = await AuthCode.findOne({ userId: user._id });
            expect(slot.tries).toBe(5);
            await AuthCode.updateOne({ userId: user._id }, { sentAt: new Date(Date.now() - 61000) });
            await request(app).post("/api/auth/resend").send({ email: person.email }).expect(200);
            expect(deliveredCode(person)).toMatch(/^\d{6}$/);
        } finally {
            warning.mockRestore();
        }
    });

    test("Reset codes work once and reset requests always return a neutral acknowledgement", async () => {
        const person = newPerson();
        await registerAndVerify(person);
        const first = await request(app).post("/api/auth/forgot").send({ email: person.email }).expect(200);
        const code = await resetCode(person);
        const again = await request(app).post("/api/auth/forgot").send({ email: person.email }).expect(200);
        expect(again.body).toEqual(first.body);
        expect(first.body.data).toEqual({ email: person.email });
        const body = { email: person.email, code, password: NEW_PASSWORD };
        const results = await Promise.all([1, 2].map(() => request(app).post("/api/auth/reset").send(body)));
        expect(results.map(r => r.status).sort()).toEqual([200, 400]);
        expect(inbox.filter(m => m.to.address === person.email && m.subject.includes("Reset"))).toHaveLength(1);
    });
});

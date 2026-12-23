import {
    createHash,
    randomBytes,
    randomInt,
    scrypt,
    timingSafeEqual
} from "node:crypto";

const KEY_LENGTH = 64;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        scrypt(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 }, (error, key) => {
            if (error) {
                reject(error);
            } else {
                resolve(key);
            }
        });
    });
}

export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt);

    return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
    const [scheme, saltHex, keyHex] = stored.split("$");

    if (scheme !== "scrypt" || !saltHex || !keyHex) {
        return false;
    }

    const expected = Buffer.from(keyHex, "hex");
    const actual = await deriveKey(password, Buffer.from(saltHex, "hex"));

    return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function newSessionToken(): string {
    return randomBytes(32).toString("base64url");
}

export function newCode(): string {
    return String(randomInt(0, 1000000)).padStart(6, "0");
}

export function sha256(value: string): string {
    return createHash("sha256").update(value).digest("hex");
}

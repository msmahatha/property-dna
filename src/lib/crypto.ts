import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { secret } from "./env";

export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const hmac = (s: string | Buffer, key = secret()) => createHmac("sha256", key).update(s).digest("hex");
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

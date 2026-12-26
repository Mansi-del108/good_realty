import "server-only";
import crypto from "node:crypto";
import { sendTransactionalEmail } from "./integrations";

export function generateCode() {
  const code = crypto.randomInt(100000, 1000000).toString();
  const salt = crypto.randomBytes(16).toString("hex");
  return { code, hash: salt + ":" + crypto.scryptSync(code, salt, 32).toString("hex") };
}

export function matchesCode(code: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash || !/^\d{6}$/.test(code)) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = crypto.scryptSync(code, salt, 32);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export async function sendCode(email: string, code: string) {
  const result = await sendTransactionalEmail({
    to: email,
    subject: "Your Good Realty verification code",
    text: `Your Good Realty verification code is ${code}. It expires in 5 minutes. If you did not request this, ignore this email.`,
  });
  if (result.status === "failed") {
    throw new Error(result.detail || "Email delivery failed.");
  }
  if (result.status === "skipped_mock" && process.env.NODE_ENV === "production") {
    throw new Error("Email delivery is not configured in production.");
  }
  return result;
}

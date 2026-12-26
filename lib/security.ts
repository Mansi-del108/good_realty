import "server-only";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";

type Bucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, Bucket>();

const BREACHED_PASSWORDS = new Set([
  "1234567890",
  "password123",
  "password1234",
  "qwerty1234",
  "goodrealty123",
  "admin12345",
  "welcome123",
  "letmein1234",
  "1111111111",
  "0000000000",
]);

export function checkRateLimit(key: string, max: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= max) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

/**
 * Verifies same-origin for cookie-authenticated state-changing requests (CSRF defense).
 * Allows non-browser CLI/test callers without Origin/Referer when they do not spoof a foreign origin.
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin && !referer) return true;
  if (!host) return false;
  const expectedHosts = new Set([
    host.toLowerCase(),
    "goodrealty.in",
    "www.goodrealty.in",
    "app.goodrealty.in",
    "admin.goodrealty.in",
    "localhost:3000",
    "localhost:3002",
    "127.0.0.1:3000",
  ]);
  for (const candidate of [origin, referer]) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (!expectedHosts.has(parsed.host.toLowerCase())) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function isBreachedPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (BREACHED_PASSWORDS.has(normalized)) return true;
  if (/^(.)\1+$/.test(normalized)) return true;
  return false;
}

export function sanitizeText(value: string): string {
  return value.replace(/[<>]/g, "").trim();
}

export function isSafeNextUrl(next: string | undefined): boolean {
  if (!next) return false;
  if (next.startsWith("/") && !next.startsWith("//")) return true;
  try {
    const parsed = new URL(next);
    return ["goodrealty.in", "www.goodrealty.in", "app.goodrealty.in"].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// ============================================================================
// RFC 6238 TOTP (Base32 secret, 30s period, 6 digits, HMAC-SHA1)
// ============================================================================
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(bytes = 20): string {
  const buf = crypto.randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(secret: string): Buffer {
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function computeTotp(secret: string, timestampMs = Date.now(), stepSec = 30): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(timestampMs / 1000 / stepSec);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export function verifyTotp(secret: string, token: string, windowSteps = 1): boolean {
  if (!/^\d{6}$/.test(token) || !secret) return false;
  const now = Date.now();
  for (let offset = -windowSteps; offset <= windowSteps; offset++) {
    const expected = computeTotp(secret, now + offset * 30_000);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token))) {
      return true;
    }
  }
  return false;
}

export function buildTotpUri(secret: string, accountLabel: string, issuer = "Good Realty Admin"): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(accountLabel)}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}`;
}

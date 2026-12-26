import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { readStore, writeStore } from "@/lib/store";
import { generateCode, sendCode } from "@/lib/email-otp";
import { checkRateLimit, getClientIp, isBreachedPassword, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  city: z.string().trim().max(100).default(""),
  sellerType: z.enum(["agent", "owner"]).default("owner"),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  password: z.string().min(10).max(128),
  role: z.enum(["buyer", "lister", "member"]),
  consent: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = checkRateLimit(`signup:ip:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Too many signup attempts. Please wait." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Check your account details." }, { status: 400 });
  }
  const d = parsed.data;
  if (isBreachedPassword(d.password)) {
    return NextResponse.json(
      { code: "WEAK_PASSWORD", message: "This password appears in known breaches. Choose a stronger passphrase." },
      { status: 400 }
    );
  }
  const store = await readStore();
  if (store.users.some((u) => !u.deletedAt && (u.email.toLowerCase() === d.email || u.phone === d.phone))) {
    return NextResponse.json({ code: "CONFLICT", message: "An account already exists with this email or phone." }, { status: 409 });
  }
  const existing = store.pendingSignups?.find((p) => p.email === d.email);
  const now = Date.now();
  if (existing && (now - existing.sentAt < 60000 || (now - existing.windowStart < 3600000 && existing.sends >= 5))) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Please wait before requesting another code." }, { status: 429 });
  }
  const { code, hash } = generateCode();
  const passwordHash = bcrypt.hashSync(d.password, 12);
  let delivery;
  try {
    delivery = await sendCode(d.email, code);
  } catch {
    return NextResponse.json({ code: "EMAIL_UNAVAILABLE", message: "Unable to send email. Please try again later." }, { status: 503 });
  }
  const fresh = await readStore();
  fresh.pendingSignups = (fresh.pendingSignups || []).filter((p) => p.email !== d.email);
  const inWindow = existing && now - existing.windowStart < 3600000;
  fresh.pendingSignups.push({
    email: d.email,
    name: d.name,
    phone: d.phone,
    passwordHash,
    role: d.role,
    city: d.city,
    sellerType: d.sellerType,
    codeHash: hash,
    expiresAt: now + 300000,
    sentAt: now,
    attempts: 0,
    sends: inWindow ? existing.sends + 1 : 1,
    windowStart: inWindow ? existing.windowStart : now,
  });
  await writeStore(fresh);
  return NextResponse.json(
    {
      code: "OTP_SENT",
      ...(delivery.status === "skipped_mock" && process.env.NODE_ENV !== "production" ? { devPreviewCode: code } : {}),
    },
    { status: 202 }
  );
}

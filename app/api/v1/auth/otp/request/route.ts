import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { generateCode, sendCode } from "@/lib/email-otp";
import { sendSmsOtp } from "@/lib/integrations";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  identifier: z.string().trim().min(3).max(254),
  channel: z.enum(["sms", "email"]).default("sms"),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = checkRateLimit(`otp:req:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Too many OTP requests." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter a valid mobile number or email." }, { status: 400 });
  }
  const cleanId = parsed.data.identifier.toLowerCase().replace(/^\+91/, "").trim();
  const store = await readStore();
  const user = store.users.find(
    (u) => !u.deletedAt && !u.suspended && (u.email.toLowerCase() === cleanId || u.phone === cleanId)
  );
  if (!user) {
    // Do not leak user existence beyond generic response
    return NextResponse.json({ code: "OTP_SENT", message: "If an account exists, a verification code has been sent." }, { status: 202 });
  }
  const { code, hash } = generateCode();
  store.otpChallenges ??= [];
  store.otpChallenges = store.otpChallenges.filter((c) => c.identifier !== user.id);
  store.otpChallenges.push({
    id: uid("otp"),
    identifier: user.id,
    channel: parsed.data.channel,
    purpose: "login",
    codeHash: hash,
    attempts: 0,
    expiresAt: Date.now() + 5 * 60 * 1000,
    createdAt: new Date().toISOString(),
  });
  let mode: "sent" | "skipped_mock" | "failed" = "skipped_mock";
  if (parsed.data.channel === "email" && user.email.includes("@")) {
    const res = await sendCode(user.email, code).catch(() => ({ status: "failed" as const }));
    mode = res.status;
  } else {
    const res = await sendSmsOtp({ phone: user.phone, code });
    mode = res.status;
  }
  await writeStore(store);
  return NextResponse.json(
    {
      code: "OTP_SENT",
      message: "Verification code sent (valid for 5 minutes).",
      ...(mode === "skipped_mock" && process.env.NODE_ENV !== "production" ? { devPreviewCode: code } : {}),
    },
    { status: 202 }
  );
}

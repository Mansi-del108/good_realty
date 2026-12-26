import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore } from "@/lib/store";
import { matchesCode } from "@/lib/email-otp";
import { createSession, SESSION_COOKIE } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  identifier: z.string().trim().min(3).max(254),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = checkRateLimit(`otp:verify:${ip}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Too many attempts." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter your identifier and 6-digit code." }, { status: 400 });
  }
  const cleanId = parsed.data.identifier.toLowerCase().replace(/^\+91/, "").trim();
  const store = await readStore();
  const user = store.users.find(
    (u) => !u.deletedAt && !u.suspended && (u.email.toLowerCase() === cleanId || u.phone === cleanId)
  );
  if (!user) {
    return NextResponse.json({ code: "INVALID_CODE", message: "Invalid or expired code." }, { status: 400 });
  }
  const challenge = store.otpChallenges?.find((c) => c.identifier === user.id && c.purpose === "login");
  if (!challenge || challenge.expiresAt < Date.now() || challenge.attempts >= 5) {
    return NextResponse.json({ code: "OTP_LOCKED", message: "Code expired or locked after 5 wrong tries." }, { status: 400 });
  }
  challenge.attempts += 1;
  if (!matchesCode(parsed.data.code, challenge.codeHash)) {
    await writeStore(store);
    return NextResponse.json({ code: "INVALID_CODE", message: "Incorrect verification code." }, { status: 400 });
  }
  user.phoneVerifiedAt ||= new Date().toISOString();
  store.otpChallenges = store.otpChallenges?.filter((c) => c.id !== challenge.id);
  await writeStore(store);

  const { token, maxAgeSec } = await createSession(user.id, {
    scope: "app",
    userAgent: request.headers.get("user-agent") || "Browser",
    ipAddress: ip,
  });
  const response = NextResponse.json({
    code: "OK",
    data: { id: user.id, name: user.name, email: user.email, roles: user.roles },
  });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
  });
  return response;
}

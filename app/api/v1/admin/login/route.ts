import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { createSession, ADMIN_SESSION_COOKIE } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin, verifyTotp } from "@/lib/security";

const schema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/, "Enter the 6-digit authenticator code."),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message: `Too many admin login attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Enter your admin credentials and 6-digit 2FA code." },
      { status: 400 }
    );
  }
  const store = await readStore();
  const idLower = parsed.data.identifier.toLowerCase();
  const user = store.users.find(
    (u) =>
      !u.deletedAt &&
      !u.suspended &&
      u.roles.includes("admin") &&
      (u.email.toLowerCase() === idLower || u.phone === parsed.data.identifier)
  );
  if (!user || !bcrypt.compareSync(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ code: "INVALID_CREDENTIALS", message: "Invalid administrator credentials." }, { status: 401 });
  }
  if (!user.twoFactorSecret || !verifyTotp(user.twoFactorSecret, parsed.data.totpCode)) {
    return NextResponse.json({ code: "INVALID_2FA", message: "Invalid two-factor authentication code." }, { status: 401 });
  }

  appendAuditLog(store, {
    actorId: user.id,
    action: "ADMIN_LOGIN_2FA",
    targetType: "session",
    targetId: user.id,
    details: `Admin 2FA sign-in from ${ip}`,
  });
  await writeStore(store);

  const { token, maxAgeSec } = await createSession(user.id, {
    scope: "admin",
    twoFactorVerified: true,
    userAgent: request.headers.get("user-agent") || "Admin Console",
    ipAddress: ip,
  });

  const response = NextResponse.json({
    code: "OK",
    data: { id: user.id, name: user.name, email: user.email, adminSubRole: user.adminSubRole || "super_admin" },
  });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
  });
  return response;
}

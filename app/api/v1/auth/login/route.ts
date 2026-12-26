import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { readStore } from "@/lib/store";
import { createSession, SESSION_COOKIE } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message: `Too many login attempts. Retry in ${ipLimit.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter a valid email and password." }, { status: 400 });
  }
  const identifier = parsed.data.email.toLowerCase();
  const acctLimit = checkRateLimit(`login:acct:${identifier}`, 10, 15 * 60 * 1000);
  if (!acctLimit.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message: `Account temporarily throttled. Retry in ${acctLimit.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const store = await readStore();
  const user = store.users.find(
    (item) => (item.email.toLowerCase() === identifier || item.phone === parsed.data.email) && !item.deletedAt
  );
  if (!user || user.suspended || !bcrypt.compareSync(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ code: "INVALID_CREDENTIALS", message: "The email or password is incorrect." }, { status: 401 });
  }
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

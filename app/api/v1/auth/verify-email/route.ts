import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { createSession, SESSION_COOKIE } from "@/lib/auth";
import { matchesCode } from "@/lib/email-otp";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const parsed = z
    .object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter the six-digit code." }, { status: 400 });
  }
  const store = await readStore();
  const email = parsed.data.email.toLowerCase();
  const pending = store.pendingSignups?.find((p) => p.email === email);
  if (!pending || pending.expiresAt < Date.now() || pending.attempts >= 5) {
    return NextResponse.json({ code: "OTP_EXPIRED", message: "Code expired or locked. Request a new code." }, { status: 400 });
  }
  pending.attempts++;
  if (!matchesCode(parsed.data.code, pending.codeHash)) {
    await writeStore(store);
    return NextResponse.json({ code: "INVALID_CODE", message: "Incorrect code." }, { status: 400 });
  }
  if (store.users.some((u) => !u.deletedAt && (u.email.toLowerCase() === email || u.phone === pending.phone))) {
    return NextResponse.json({ code: "CONFLICT", message: "Account already exists." }, { status: 409 });
  }
  const now = new Date().toISOString();
  const user = {
    id: uid("user"),
    name: pending.name,
    email,
    phone: pending.phone,
    passwordHash: pending.passwordHash,
    city: pending.city,
    sellerType: pending.role === "lister" ? pending.sellerType : undefined,
    roles: [pending.role],
    suspended: false,
    verified: false,
    emailVerifiedAt: now,
    createdAt: now,
  };
  store.users.push(user);
  store.consents ??= [];
  store.consents.push({
    id: uid("consent"),
    userId: user.id,
    consentType: "dpdp_account_registration",
    version: "v1.0",
    agreed: true,
    createdAt: now,
  });
  if (pending.role === "member") {
    store.memberships.push({
      id: uid("membership"),
      userId: user.id,
      tier: "Applied",
      status: "APPLICATION",
      renewalDate: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  store.pendingSignups = store.pendingSignups?.filter((p) => p.email !== email);
  await dispatchNotification(
    {
      userId: user.id,
      eventType: "ACCOUNT_VERIFIED",
      title: "Welcome to Good Realty",
      body: `Your Good Realty account has been verified and activated.`,
      email,
      phone: user.phone,
      link: pending.role === "lister" ? "/seller" : "/buyer",
    },
    store
  );
  await writeStore(store);
  const { token, maxAgeSec } = await createSession(user.id, {
    scope: "app",
    userAgent: request.headers.get("user-agent") || "Browser",
    ipAddress: request.headers.get("x-forwarded-for") || "127.0.0.1",
  });
  const response = NextResponse.json({ code: "OK", data: { id: user.id, roles: user.roles } }, { status: 201 });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
  });
  return response;
}

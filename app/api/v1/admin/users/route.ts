import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog, type Role } from "@/lib/store";
import { requireRole } from "@/lib/auth";
import { generateTotpSecret, verifySameOrigin } from "@/lib/security";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({
    code: "OK",
    data: store.users.map(({ passwordHash, twoFactorSecret, ...user }) => user),
  });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const parsed = z
    .object({
      userId: z.string().min(1),
      suspended: z.boolean().optional(),
      roles: z.array(z.enum(["buyer", "lister", "member", "admin"])).min(1).optional(),
      resetTwoFactor: z.boolean().optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid user update." }, { status: 400 });
  }
  const store = await readStore();
  const user = store.users.find((item) => item.id === parsed.data.userId && !item.deletedAt);
  if (!user) return NextResponse.json({ code: "NOT_FOUND", message: "User not found." }, { status: 404 });
  if (user.id === admin.id && parsed.data.suspended === true) {
    return NextResponse.json({ code: "INVALID_ACTION", message: "You cannot suspend your own administrator account." }, { status: 400 });
  }

  if (typeof parsed.data.suspended === "boolean") {
    user.suspended = parsed.data.suspended;
    if (parsed.data.suspended) {
      store.sessions = store.sessions.filter((s) => s.userId !== user.id);
    }
  }
  if (parsed.data.roles) {
    user.roles = parsed.data.roles as Role[];
  }
  let rotatedSecret: string | undefined;
  if (parsed.data.resetTwoFactor) {
    rotatedSecret = generateTotpSecret();
    user.twoFactorSecret = rotatedSecret;
    user.twoFactorEnabled = true;
  }

  appendAuditLog(store, {
    actorId: admin.id,
    action: "ADMIN_USER_UPDATED",
    targetType: "user",
    targetId: user.id,
    details: JSON.stringify({
      suspended: parsed.data.suspended,
      roles: parsed.data.roles,
      resetTwoFactor: parsed.data.resetTwoFactor,
    }),
  });
  await writeStore(store);
  return NextResponse.json({
    code: "OK",
    data: { id: user.id, suspended: user.suspended, roles: user.roles, ...(rotatedSecret ? { newTotpSecret: rotatedSecret } : {}) },
  });
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { isBreachedPassword, verifySameOrigin } from "@/lib/security";

const schema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(10).max(128),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Provide a valid token and password (10+ characters)." }, { status: 400 });
  }
  if (isBreachedPassword(parsed.data.newPassword)) {
    return NextResponse.json({ code: "WEAK_PASSWORD", message: "Choose a stronger, non-breached password." }, { status: 400 });
  }
  const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
  const store = await readStore();
  const record = store.passwordResets?.find(
    (r) => r.tokenHash === tokenHash && !r.usedAt && r.expiresAt > Date.now()
  );
  if (!record) {
    return NextResponse.json({ code: "INVALID_TOKEN", message: "Reset link is invalid or has expired." }, { status: 400 });
  }
  const user = store.users.find((u) => u.id === record.userId && !u.deletedAt);
  if (!user) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Account not found." }, { status: 404 });
  }
  user.passwordHash = bcrypt.hashSync(parsed.data.newPassword, 12);
  record.usedAt = new Date().toISOString();
  // Revoke all existing sessions on password reset
  store.sessions = store.sessions.filter((s) => s.userId !== user.id);
  appendAuditLog(store, {
    actorId: user.id,
    action: "PASSWORD_RESET_COMPLETED",
    targetType: "user",
    targetId: user.id,
    details: "All active sessions revoked",
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", message: "Password updated. Sign in with your new password." });
}

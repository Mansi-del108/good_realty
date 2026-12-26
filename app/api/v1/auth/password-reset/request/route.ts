import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { sendTransactionalEmail } from "@/lib/integrations";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const rl = checkRateLimit(`pwreset:${getClientIp(request)}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Please wait before requesting another reset." }, { status: 429 });
  }
  const parsed = z.object({ email: z.string().email() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter a valid email address." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const store = await readStore();
  const user = store.users.find((u) => !u.deletedAt && u.email.toLowerCase() === email);
  if (!user) {
    return NextResponse.json({ code: "OK", message: "If an account matches this email, a 30-minute reset link was sent." });
  }
  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  store.passwordResets ??= [];
  store.passwordResets.push({
    id: uid("pwr"),
    userId: user.id,
    tokenHash,
    expiresAt: Date.now() + 30 * 60 * 1000, // 30 minutes per PRD
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const resetLink = `${baseUrl}/login?resetToken=${rawToken}`;
  const res = await sendTransactionalEmail({
    to: email,
    subject: "Reset your Good Realty password",
    text: `Use this link within 30 minutes to reset your Good Realty password: ${resetLink}`,
  });
  await writeStore(store);
  return NextResponse.json({
    code: "OK",
    message: "If an account matches this email, a 30-minute reset link was sent.",
    ...(res.status === "skipped_mock" && process.env.NODE_ENV !== "production" ? { devPreviewToken: rawToken } : {}),
  });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { requireRole } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  return NextResponse.json({ code: "OK", data: (await readStore()).verifications });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const parsed = z
    .object({
      verificationId: z.string(),
      status: z.enum(["APPROVED", "REJECTED"]),
      reason: z.string().max(2000).default(""),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid verification decision." }, { status: 400 });
  }
  if (parsed.data.status === "REJECTED" && !parsed.data.reason.trim()) {
    return NextResponse.json({ code: "REASON_REQUIRED", message: "Provide a reason when rejecting verification." }, { status: 400 });
  }
  const store = await readStore();
  const verification = store.verifications.find((item) => item.id === parsed.data.verificationId);
  if (!verification) return NextResponse.json({ code: "NOT_FOUND", message: "Verification not found." }, { status: 404 });
  verification.status = parsed.data.status;
  verification.reason = parsed.data.reason;
  verification.reviewedBy = admin.id;
  verification.reviewedAt = new Date().toISOString();

  const seller = store.users.find((item) => item.id === verification.userId);
  if (seller) {
    if (parsed.data.status === "APPROVED") seller.verified = true;
    await dispatchNotification(
      {
        userId: seller.id,
        eventType: `VERIFICATION_${parsed.data.status}`,
        title: `Seller verification ${parsed.data.status.toLowerCase()}`,
        body:
          parsed.data.status === "APPROVED"
            ? "Your lister identity & authority documents have been verified."
            : `Your verification submission was rejected: ${parsed.data.reason}`,
        email: seller.email.includes("@") ? seller.email : undefined,
        phone: seller.phone,
        link: "/seller#verification",
      },
      store
    );
  }
  appendAuditLog(store, {
    actorId: admin.id,
    action: `SELLER_VERIFICATION_${parsed.data.status}`,
    targetType: "verification",
    targetId: verification.id,
    details: parsed.data.reason || "Approved",
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: verification });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { createMembershipPaymentLink } from "@/lib/integrations";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const store = await readStore();
  const data = store.memberships.map((m) => {
    const user = store.users.find((u) => u.id === m.userId);
    return { ...m, userName: user?.name || "Unknown", userEmail: user?.email || "", userPhone: user?.phone || "" };
  });
  return NextResponse.json({ code: "OK", data });
}

const patchSchema = z.object({
  membershipId: z.string().min(1),
  status: z.enum(["APPLICATION", "CALL_BOOKED", "APPROVED", "PAYMENT_LINK_SENT", "PAID", "ACTIVE", "RENEWAL_DUE", "REJECTED"]),
  tier: z.string().trim().max(60).optional(),
  relationshipManagerId: z.string().optional(),
  renewalDate: z.string().nullable().optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
  generatePaymentLink: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid membership update." }, { status: 400 });
  }
  const store = await readStore();
  const membership = store.memberships.find((m) => m.id === parsed.data.membershipId);
  if (!membership) return NextResponse.json({ code: "NOT_FOUND", message: "Membership application not found." }, { status: 404 });

  const user = store.users.find((u) => u.id === membership.userId);
  membership.status = parsed.data.status;
  if (parsed.data.tier) membership.tier = parsed.data.tier;
  if (parsed.data.relationshipManagerId !== undefined) membership.relationshipManagerId = parsed.data.relationshipManagerId;
  if (parsed.data.renewalDate !== undefined) membership.renewalDate = parsed.data.renewalDate;
  if (parsed.data.reviewNotes !== undefined) membership.reviewNotes = parsed.data.reviewNotes;
  membership.updatedAt = new Date().toISOString();

  if (parsed.data.generatePaymentLink && user) {
    const link = await createMembershipPaymentLink({
      applicationId: membership.id,
      tier: membership.tier,
      amountInr: 150000,
      customerName: user.name,
      customerEmail: user.email,
      customerPhone: user.phone,
    });
    membership.paymentLinkUrl = link.url;
    membership.paymentReference = link.reference;
    if (membership.status === "APPROVED") membership.status = "PAYMENT_LINK_SENT";
  }

  if (["PAID", "ACTIVE"].includes(membership.status)) {
    membership.renewalDate ||= new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    if (user && !user.roles.includes("member")) {
      user.roles.push("member");
    }
  }

  if (user && ["APPROVED", "PAYMENT_LINK_SENT", "ACTIVE", "REJECTED"].includes(membership.status)) {
    await dispatchNotification(
      {
        userId: user.id,
        eventType: `MEMBERSHIP_${membership.status}`,
        title: `Private Circle update: ${membership.status.replaceAll("_", " ")}`,
        body: membership.paymentLinkUrl
          ? `Your Private Circle membership has been approved. Complete activation via: ${membership.paymentLinkUrl}`
          : `Your Private Circle status is now ${membership.status}.`,
        email: user.email.includes("@") ? user.email : undefined,
        phone: user.phone,
        link: "/private-circle",
      },
      store
    );
  }

  appendAuditLog(store, {
    actorId: admin.id,
    action: "ADMIN_MEMBERSHIP_UPDATED",
    targetType: "membership",
    targetId: membership.id,
    details: JSON.stringify(parsed.data),
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: membership });
}

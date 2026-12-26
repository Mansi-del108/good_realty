import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

const schema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REMOVE"]),
  reason: z.string().trim().max(500).default(""),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });

  const { id, memberId } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid action." }, { status: 400 });

  const store = await readStore();
  const community = (store.communities || []).find((c) => c.id === id);
  if (!community) return NextResponse.json({ code: "NOT_FOUND", message: "Community not found." }, { status: 404 });

  if (community.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json(
      { code: "FORBIDDEN", message: "Only the community owner can approve or reject membership requests." },
      { status: 403 }
    );
  }

  const membership = (store.communityMembers || []).find((m) => m.id === memberId && m.communityId === id);
  if (!membership) return NextResponse.json({ code: "NOT_FOUND", message: "Membership record not found." }, { status: 404 });

  if (parsed.data.action === "REMOVE") {
    store.communityMembers = (store.communityMembers || []).filter((m) => m.id !== memberId);
    appendAuditLog(store, {
      actorId: user.id,
      action: "COMMUNITY_MEMBER_REMOVED",
      targetType: "community",
      targetId: community.id,
      details: `Removed buyer ${membership.buyerId}`,
    });
    await writeStore(store);
    return NextResponse.json({ code: "OK" });
  }

  membership.status = parsed.data.action === "APPROVE" ? "APPROVED" : "REJECTED";
  membership.reason = parsed.data.reason;
  membership.updatedAt = new Date().toISOString();

  const buyer = store.users.find((u) => u.id === membership.buyerId);
  if (buyer) {
    await dispatchNotification(
      {
        userId: buyer.id,
        eventType: `COMMUNITY_MEMBERSHIP_${membership.status}`,
        title:
          membership.status === "APPROVED"
            ? `Approved for ${community.name}`
            : `Membership update for ${community.name}`,
        body:
          membership.status === "APPROVED"
            ? `Your request to join "${community.name}" was approved. You now have private access.`
            : `Your request to join "${community.name}" was declined${parsed.data.reason ? `: ${parsed.data.reason}` : "."}`,
        email: buyer.email.includes("@") ? buyer.email : undefined,
        phone: buyer.phone,
        link: "/buyer#communities",
      },
      store
    );
  }

  appendAuditLog(store, {
    actorId: user.id,
    action: `COMMUNITY_MEMBER_${membership.status}`,
    targetType: "community",
    targetId: community.id,
    details: `Buyer ${membership.buyerId}`,
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: membership });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

const schema = z.object({
  status: z.enum(["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED"]).optional(),
  preferredAt: z.string().trim().max(80).optional(),
  details: z.string().trim().max(2000).optional(),
  cancelReason: z.string().trim().max(500).optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid viewing update." }, { status: 400 });
  }
  const store = await readStore();
  const viewing = store.viewings.find((v) => v.id === id);
  if (!viewing) return NextResponse.json({ code: "NOT_FOUND", message: "Viewing not found." }, { status: 404 });
  const listing = store.listings.find((l) => l.id === viewing.listingId);
  const isBuyer = viewing.buyerId === user.id;
  const isOwner = Boolean(listing && listing.ownerId === user.id);
  const isAdmin = user.roles.includes("admin");

  if (!isBuyer && !isOwner && !isAdmin) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Not authorized to manage this viewing." }, { status: 403 });
  }

  // Buyers can only cancel or reschedule (back to REQUESTED with new preferredAt/details)
  if (isBuyer && !isOwner && !isAdmin) {
    if (parsed.data.status && !["CANCELLED", "REQUESTED"].includes(parsed.data.status)) {
      return NextResponse.json({ code: "FORBIDDEN", message: "Buyers can only reschedule or cancel viewings." }, { status: 403 });
    }
  }

  if (parsed.data.status) viewing.status = parsed.data.status;
  if (parsed.data.preferredAt !== undefined) viewing.preferredAt = parsed.data.preferredAt;
  if (parsed.data.details !== undefined) viewing.details = parsed.data.details;
  if (parsed.data.cancelReason !== undefined) viewing.cancelReason = parsed.data.cancelReason;
  viewing.updatedAt = new Date().toISOString();

  if (viewing.buyerId && (parsed.data.status === "CONFIRMED" || parsed.data.status === "CANCELLED")) {
    const buyer = store.users.find((u) => u.id === viewing.buyerId);
    await dispatchNotification(
      {
        userId: viewing.buyerId,
        eventType: parsed.data.status === "CONFIRMED" ? "VIEWING_CONFIRMED" : "VIEWING_CANCELLED",
        title: `Viewing ${parsed.data.status.toLowerCase()} for ${listing?.title || "residence"}`,
        body:
          parsed.data.status === "CONFIRMED"
            ? `Your viewing for ${listing?.title || "the residence"} has been confirmed.`
            : `Your viewing was cancelled${parsed.data.cancelReason ? `: ${parsed.data.cancelReason}` : "."}`,
        email: buyer?.email.includes("@") ? buyer.email : undefined,
        phone: buyer?.phone,
        link: "/buyer#activity",
      },
      store
    );
  }
  if (listing && isBuyer && !isOwner) {
    await dispatchNotification(
      {
        userId: listing.ownerId,
        eventType: parsed.data.status === "CANCELLED" ? "VIEWING_CANCELLED" : "VIEWING_RESCHEDULED",
        title: `Buyer updated viewing for ${listing.title}`,
        body: `${viewing.name} updated viewing status to ${viewing.status}${viewing.preferredAt ? ` (${viewing.preferredAt})` : ""}.`,
        link: "/seller#activity",
      },
      store
    );
  }
  appendAuditLog(store, {
    actorId: user.id,
    action: "VIEWING_UPDATED",
    targetType: "viewing",
    targetId: viewing.id,
    details: JSON.stringify(parsed.data),
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: viewing });
}

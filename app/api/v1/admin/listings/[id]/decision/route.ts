import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog, recordListingStatusHistory } from "@/lib/store";
import { requireRole } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

const schema = z.object({
  decision: z.enum(["APPROVE", "REQUEST_CHANGES", "REJECT"]),
  reason: z.string().trim().max(2000).default(""),
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Provide a valid decision." }, { status: 400 });
  const { id } = await context.params;
  const store = await readStore();
  const listing = store.listings.find((item) => item.id === id && !item.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  if (listing.status !== "IN_REVIEW") {
    return NextResponse.json({ code: "INVALID_STATUS", message: "Only listings in review can be decided." }, { status: 409 });
  }
  if (listing.price < 50000000) {
    return NextResponse.json({ code: "PRICE_FLOOR", message: "Property price must be at least ₹5 Crore." }, { status: 400 });
  }

  const oldStatus = listing.status;
  if (parsed.data.decision === "APPROVE") {
    listing.status = "LIVE";
    listing.approvedAt = new Date().toISOString();
    listing.adminFeedback = "";
    listing.rejectionReason = "";
  } else if (parsed.data.decision === "REQUEST_CHANGES") {
    if (!parsed.data.reason) {
      return NextResponse.json({ code: "REASON_REQUIRED", message: "A change-request reason is required." }, { status: 400 });
    }
    listing.status = "CHANGES_REQUESTED";
    listing.adminFeedback = parsed.data.reason;
  } else {
    if (!parsed.data.reason) {
      return NextResponse.json({ code: "REASON_REQUIRED", message: "A rejection reason is required." }, { status: 400 });
    }
    listing.status = "REJECTED";
    listing.rejectionReason = parsed.data.reason;
  }
  listing.updatedAt = new Date().toISOString();

  recordListingStatusHistory(store, {
    listingId: listing.id,
    actorId: admin.id,
    oldStatus,
    newStatus: listing.status,
    reason: parsed.data.reason || "Approved for publication",
  });
  appendAuditLog(store, {
    actorId: admin.id,
    action: `LISTING_${parsed.data.decision}`,
    targetType: "listing",
    targetId: listing.id,
    details: parsed.data.reason || "Approved",
  });

  const seller = store.users.find((u) => u.id === listing.ownerId);
  if (seller) {
    const titleMap = {
      APPROVE: `Listing approved: ${listing.title}`,
      REQUEST_CHANGES: `Changes requested: ${listing.title}`,
      REJECT: `Listing rejected: ${listing.title}`,
    };
    const bodyMap = {
      APPROVE: `Your listing "${listing.title}" is now LIVE on Good Realty.`,
      REQUEST_CHANGES: `Administrator requested changes on "${listing.title}": ${parsed.data.reason}`,
      REJECT: `Your listing "${listing.title}" was rejected: ${parsed.data.reason}`,
    };
    await dispatchNotification(
      {
        userId: seller.id,
        eventType: `LISTING_${parsed.data.decision}`,
        title: titleMap[parsed.data.decision],
        body: bodyMap[parsed.data.decision],
        email: seller.email.includes("@") ? seller.email : undefined,
        phone: seller.phone,
        link: "/seller#listings",
      },
      store
    );
  }

  await writeStore(store);
  revalidatePath("/", "layout");
  return NextResponse.json({ code: "OK", data: listing });
}

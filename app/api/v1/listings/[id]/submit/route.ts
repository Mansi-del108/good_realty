import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore, appendAuditLog, recordListingStatusHistory } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { validateListingForSubmission } from "@/lib/listing-schema";
import { verifySameOrigin } from "@/lib/security";
import { notifyAllAdmins } from "@/lib/services/notifications";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  const store = await readStore();
  const listing = store.listings.find((item) => item.id === id && !item.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  if (listing.ownerId !== user.id) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only the listing owner can submit this listing." }, { status: 403 });
  }
  if (!["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(listing.status)) {
    return NextResponse.json({ code: "INVALID_STATUS", message: "This listing cannot be submitted in its current state." }, { status: 409 });
  }
  const errors = validateListingForSubmission(listing);
  if (errors.length > 0) {
    return NextResponse.json({ code: "SUBMISSION_VALIDATION_ERROR", message: errors[0], errors }, { status: 400 });
  }
  const oldStatus = listing.status;
  listing.status = "IN_REVIEW";
  listing.adminFeedback = "";
  listing.rejectionReason = "";
  listing.updatedAt = new Date().toISOString();

  recordListingStatusHistory(store, {
    listingId: listing.id,
    actorId: user.id,
    oldStatus,
    newStatus: "IN_REVIEW",
    reason: "Submitted for admin approval",
  });
  appendAuditLog(store, {
    actorId: user.id,
    action: "LISTING_SUBMITTED",
    targetType: "listing",
    targetId: listing.id,
    details: "Submitted for admin review",
  });
  await notifyAllAdmins(
    {
      eventType: "LISTING_SUBMITTED",
      title: "New listing awaiting review",
      body: `${user.name} submitted "${listing.title}" (${listing.city}) for approval.`,
      link: "/admin#review",
    },
    store
  );
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: listing });
}

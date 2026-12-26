import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { readStore, writeStore, appendAuditLog, recordListingStatusHistory } from "@/lib/store";
import { listingSchema } from "@/lib/listing-schema";
import { verifySameOrigin } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Admin access required." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      changes: listingSchema.partial().strict().optional(),
      action: z.enum(["PUBLISH", "UNPUBLISH", "MARK_SOLD"]).optional(),
    })
    .strict()
    .safeParse(body);
  if (!parsed.success || (!parsed.data.changes && !parsed.data.action)) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid update." }, { status: 400 });
  }
  const { id } = await context.params;
  const store = await readStore();
  const listing = store.listings.find((l) => l.id === id && !l.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  const changes = Object.fromEntries(
    Object.entries(parsed.data.changes || {}).filter(([key]) => Object.prototype.hasOwnProperty.call(body?.changes || {}, key))
  );
  const urls = [
    ...((changes.images as string[]) || []),
    ...((changes.floorPlans as string[]) || []),
    ...((changes.videos as string[]) || []),
  ];
  if (
    urls.some(
      (url) =>
        url.startsWith("/api/v1/media/") &&
        !store.media?.some(
          (m) => m.id === url.split("/").pop() && m.purpose !== "verification" && (m.ownerId === listing.ownerId || m.ownerId === admin.id)
        )
    )
  ) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid media." }, { status: 400 });
  }
  const candidate = { ...listing, ...changes };
  if (parsed.data.action === "PUBLISH" && !listing.approvedAt) {
    return NextResponse.json({ code: "INVALID_STATUS", message: "Approve this listing through the review queue first." }, { status: 409 });
  }
  if ((parsed.data.action === "PUBLISH" || listing.status === "LIVE") && !listingSchema.safeParse(candidate).success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Complete valid listing details before publishing." }, { status: 400 });
  }
  const oldStatus = listing.status;
  Object.assign(listing, changes);
  if (parsed.data.action === "PUBLISH") listing.status = "LIVE";
  if (parsed.data.action === "UNPUBLISH") {
    if (listing.status === "LIVE") listing.approvedAt ||= new Date().toISOString();
    listing.status = "WITHDRAWN";
  }
  if (parsed.data.action === "MARK_SOLD") {
    listing.status = "SOLD";
  }
  listing.updatedAt = new Date().toISOString();
  if (oldStatus !== listing.status) {
    recordListingStatusHistory(store, {
      listingId: listing.id,
      actorId: admin.id,
      oldStatus,
      newStatus: listing.status,
      reason: `Admin action: ${parsed.data.action}`,
    });
  }
  appendAuditLog(store, {
    actorId: admin.id,
    action: "ADMIN_LISTING_" + (parsed.data.action || "EDIT"),
    targetType: "listing",
    targetId: id,
    details: "",
  });
  await writeStore(store);
  revalidatePath("/", "layout");
  return NextResponse.json({ code: "OK", data: listing });
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Admin access required." }, { status: 403 });
  const { id } = await context.params;
  const store = await readStore();
  const listing = store.listings.find((l) => l.id === id && !l.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  const oldStatus = listing.status;
  listing.status = "WITHDRAWN";
  listing.deletedAt = new Date().toISOString();
  listing.updatedAt = listing.deletedAt;
  recordListingStatusHistory(store, {
    listingId: listing.id,
    actorId: admin.id,
    oldStatus,
    newStatus: "WITHDRAWN",
    reason: "Removed/archived by admin",
  });
  appendAuditLog(store, {
    actorId: admin.id,
    action: "ADMIN_LISTING_DELETE",
    targetType: "listing",
    targetId: id,
    details: "Archived",
  });
  await writeStore(store);
  revalidatePath("/", "layout");
  return NextResponse.json({ code: "OK" });
}

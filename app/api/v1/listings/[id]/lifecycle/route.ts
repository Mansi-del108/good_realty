import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { readStore, writeStore, appendAuditLog, recordListingStatusHistory } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required" }, { status: 401 });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const store = await readStore();
  const listing = store.listings.find((l) => l.id === id && !l.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Not found" }, { status: 404 });
  if (listing.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Forbidden" }, { status: 403 });
  }
  if (
    !["LIVE", "DRAFT", "IN_REVIEW", "CHANGES_REQUESTED", "REJECTED"].includes(listing.status) ||
    !["SOLD", "WITHDRAWN"].includes(body?.status) ||
    (body.status === "SOLD" && listing.status !== "LIVE")
  ) {
    return NextResponse.json({ code: "INVALID_STATUS", message: "Invalid transition" }, { status: 409 });
  }
  const oldStatus = listing.status;
  listing.status = body.status;
  listing.updatedAt = new Date().toISOString();
  recordListingStatusHistory(store, {
    listingId: listing.id,
    actorId: user.id,
    oldStatus,
    newStatus: body.status,
    reason: `Changed to ${body.status}`,
  });
  appendAuditLog(store, {
    actorId: user.id,
    action: "LISTING_" + body.status,
    targetType: "listing",
    targetId: id,
    details: `Transitioned from ${oldStatus} to ${body.status}`,
  });
  await writeStore(store);
  revalidatePath("/", "layout");
  return NextResponse.json({ code: "OK", data: listing });
}

import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { listingSchema } from "@/lib/listing-schema";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const store = await readStore();
  const listing = store.listings.find((item) => (item.id === id || item.slug === id) && !item.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });

  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  const isOwnerOrAdmin = Boolean(user && (listing.ownerId === user.id || user.roles.includes("admin")));

  if (listing.status !== "LIVE" && !isOwnerOrAdmin) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  }

  if (listing.privateListing && !isOwnerOrAdmin) {
    const activeMembership =
      user &&
      store.memberships.find(
        (m) =>
          m.userId === user.id &&
          ["ACTIVE", "PAID"].includes(m.status) &&
          (!m.renewalDate || new Date(m.renewalDate).getTime() > Date.now())
      );
    const hasGrant =
      activeMembership &&
      (store.privateAccess || []).some(
        (pa) => pa.membershipId === activeMembership.id && pa.listingId === listing.id && pa.status === "granted"
      );
    if (!hasGrant) {
      return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
    }
  }

  if (!isOwnerOrAdmin && listing.status === "LIVE") {
    listing.viewCount = (listing.viewCount || 0) + 1;
    await writeStore(store);
  }

  const sanitized =
    !isOwnerOrAdmin && listing.priceOnRequest
      ? { ...listing, price: null, priceDisplay: "Price on request" }
      : listing;

  return NextResponse.json({ code: "OK", data: sanitized });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await context.params;
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  const store = await readStore();
  const listing = store.listings.find((item) => item.id === id && !item.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  if (listing.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only the listing owner can edit this listing." }, { status: 403 });
  }
  if (listing.status === "LIVE" && !user.roles.includes("admin")) {
    return NextResponse.json(
      { code: "FORBIDDEN", message: "Withdraw or request an update through an administrator." },
      { status: 403 }
    );
  }
  if (!["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(listing.status) && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "INVALID_STATUS", message: "Only draft or returned listings can be edited." }, { status: 409 });
  }
  const body = await request.json().catch(() => null);
  const parsed = listingSchema.partial().strict().safeParse(body);
  if (!parsed.success || Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Provide valid listing fields.", errors: parsed.success ? undefined : parsed.error.flatten() }, { status: 400 });
  }
  const changes = Object.fromEntries(
    Object.entries(parsed.data).filter(([key]) => Object.prototype.hasOwnProperty.call(body, key))
  );
  const candidate = { ...listing, ...changes };
  if (candidate.superArea && candidate.superArea < candidate.carpetArea) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Super area cannot be smaller than carpet area." }, { status: 400 });
  }
  const urls = [
    ...((changes.images as string[]) || []),
    ...((changes.floorPlans as string[]) || []),
    ...((changes.videos as string[]) || []),
  ];
  if (
    urls.some(
      (url) =>
        url.startsWith("/api/v1/media/") &&
        !store.media?.some((m) => m.id === url.split("/").pop() && m.purpose !== "verification" && m.ownerId === listing.ownerId)
    )
  ) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Invalid media ownership" }, { status: 403 });
  }
  Object.assign(listing, changes, { updatedAt: new Date().toISOString() });
  if (listing.status !== "DRAFT" && !user.roles.includes("admin")) listing.status = "DRAFT";
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: listing });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await context.params;
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  const store = await readStore();
  const listing = store.listings.find((item) => item.id === id && !item.deletedAt);
  if (!listing) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  if (listing.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only the listing owner can withdraw this listing." }, { status: 403 });
  }
  listing.status = "WITHDRAWN";
  listing.deletedAt = new Date().toISOString();
  listing.updatedAt = listing.deletedAt;
  appendAuditLog(store, {
    actorId: user.id,
    action: "LISTING_WITHDRAWN_DELETED",
    targetType: "listing",
    targetId: listing.id,
    details: "Listing withdrawn/archived by owner",
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

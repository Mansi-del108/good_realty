import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  const parsed = z
    .object({ listingId: z.string().min(1), saved: z.boolean() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid saved-home request." }, { status: 400 });
  }
  const store = await readStore();
  const listing = store.listings.find((item) => item.id === parsed.data.listingId || item.slug === parsed.data.listingId);
  if (!listing || listing.status !== "LIVE" || listing.deletedAt) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  }
  if (listing.privateListing) {
    const activeMembership = store.memberships.find((m) => m.userId === user.id && ["ACTIVE", "PAID"].includes(m.status));
    const hasGrant =
      activeMembership &&
      (store.privateAccess || []).some(
        (pa) => pa.membershipId === activeMembership.id && pa.listingId === listing.id && pa.status === "granted"
      );
    if (!hasGrant) return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  }
  store.savedHomes = store.savedHomes.filter((item) => !(item.userId === user.id && item.listingId === listing.id));
  if (parsed.data.saved) store.savedHomes.push({ userId: user.id, listingId: listing.id, createdAt: new Date().toISOString() });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: { saved: parsed.data.saved } });
}

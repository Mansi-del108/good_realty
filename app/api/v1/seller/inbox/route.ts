import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const seller = await requireRole(["lister", "admin"]);
  if (!seller) return NextResponse.json({ code: "FORBIDDEN", message: "Seller access is required." }, { status: 403 });
  const store = await readStore();
  const listingIds = store.listings.filter(listing => listing.ownerId === seller.id).map(listing => listing.id);
  return NextResponse.json({ code: "OK", data: {
    enquiries: store.enquiries.filter(item => listingIds.includes(item.listingId)),
    viewings: store.viewings.filter(item => listingIds.includes(item.listingId)),
  } });
}

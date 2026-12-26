import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function GET() {
  const seller = await requireRole(["lister", "admin"]);
  if (!seller) return NextResponse.json({ code: "FORBIDDEN", message: "Seller access required." }, { status: 403 });
  const store = await readStore();
  const listings = store.listings.filter((l) => l.ownerId === seller.id && !l.deletedAt);
  const stats = listings.map((l) => ({
    listingId: l.id,
    title: l.title,
    status: l.status,
    views: l.viewCount || 0,
    saves: store.savedHomes.filter((s) => s.listingId === l.id).length,
    enquiries: store.enquiries.filter((e) => e.listingId === l.id).length,
    viewings: store.viewings.filter((v) => v.listingId === l.id).length,
  }));
  return NextResponse.json({ code: "OK", data: stats });
}

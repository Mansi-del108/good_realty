import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: {
    buyers: store.users.filter(user => user.roles.includes("buyer")).length,
    sellers: store.users.filter(user => user.roles.includes("lister")).length,
    listings: store.listings.length,
    live: store.listings.filter(listing => listing.status === "LIVE").length,
    pending: store.listings.filter(listing => listing.status === "IN_REVIEW").length,
    rejected: store.listings.filter(listing => listing.status === "REJECTED").length,
    enquiries: store.enquiries.length,
    viewings: store.viewings.length,
  } });
}

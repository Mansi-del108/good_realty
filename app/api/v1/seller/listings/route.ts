import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const seller = await requireRole(["lister", "admin"]);
  if (!seller) return NextResponse.json({ code: "FORBIDDEN", message: "Seller access is required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: store.listings.filter(listing => listing.ownerId === seller.id || seller.roles.includes("admin")) });
}

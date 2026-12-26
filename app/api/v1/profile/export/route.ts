import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const store = await readStore();
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      city: user.city || null,
      roles: user.roles,
      verified: user.verified,
      createdAt: user.createdAt,
    },
    listings: store.listings.filter((l) => l.ownerId === user.id),
    enquiries: store.enquiries.filter((e) => e.buyerId === user.id),
    viewings: store.viewings.filter((v) => v.buyerId === user.id),
    savedHomes: store.savedHomes.filter((s) => s.userId === user.id),
    savedSearches: store.savedSearches.filter((s) => s.userId === user.id),
    memberships: store.memberships.filter((m) => m.userId === user.id),
    consents: (store.consents || []).filter((c) => c.userId === user.id),
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="good-realty-personal-data-${user.id}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

import { NextResponse } from "next/server";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { getMemberPrivateProperties } from "@/lib/public-properties";
import { readStore } from "@/lib/store";

export async function GET() {
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED", message: "Private Circle membership required." }, { status: 401 });
  }
  if (user.roles.includes("admin")) {
    const privates = (await readStore()).listings.filter((l) => l.status === "LIVE" && l.privateListing && !l.deletedAt);
    return NextResponse.json({ code: "OK", data: privates });
  }
  const properties = await getMemberPrivateProperties(user.id);
  if (properties.length === 0) {
    const store = await readStore();
    const hasActive = store.memberships.some((m) => m.userId === user.id && ["ACTIVE", "PAID"].includes(m.status));
    if (!hasActive) {
      return NextResponse.json({ code: "FORBIDDEN", message: "Active Private Circle membership required." }, { status: 403 });
    }
  }
  return NextResponse.json({ code: "OK", data: properties.map((p) => p.listing) });
}

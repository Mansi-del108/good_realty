import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: {
    savedHomes: store.savedHomes.filter(item => item.userId === user.id),
    savedSearches: store.savedSearches.filter(item => item.userId === user.id),
    enquiries: store.enquiries.filter(item => item.buyerId === user.id),
    viewings: store.viewings.filter(item => item.buyerId === user.id),
  } });
}

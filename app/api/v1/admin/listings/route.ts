import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access is required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: store.listings });
}

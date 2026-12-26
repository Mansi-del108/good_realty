import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { readStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("pageSize") || 50)));
  const store = await readStore();
  const sorted = [...store.auditLog].reverse();
  const total = sorted.length;
  const data = sorted.slice((page - 1) * pageSize, page * pageSize);
  return NextResponse.json({ code: "OK", data, pagination: { page, pageSize, total } });
}

export async function POST() {
  return NextResponse.json({ code: "METHOD_NOT_ALLOWED", message: "Audit logs are append-only." }, { status: 405 });
}
export async function PATCH() {
  return NextResponse.json({ code: "METHOD_NOT_ALLOWED", message: "Audit logs are append-only." }, { status: 405 });
}
export async function DELETE() {
  return NextResponse.json({ code: "METHOD_NOT_ALLOWED", message: "Audit logs are append-only." }, { status: 405 });
}

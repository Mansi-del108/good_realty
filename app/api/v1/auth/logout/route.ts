import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const scope = request.nextUrl.searchParams.get("scope") === "admin" ? "admin" : "all";
  await destroySession(scope);
  return NextResponse.json({ code: "OK" });
}

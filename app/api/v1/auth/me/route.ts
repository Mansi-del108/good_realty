import { NextResponse } from "next/server";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  const adminUser = user ? null : await getAdminSessionUser();
  const active = user ?? adminUser;
  if (!active) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to continue." }, { status: 401 });
  return NextResponse.json({
    code: "OK",
    data: {
      id: active.id,
      name: active.name,
      email: active.email,
      phone: active.phone,
      city: active.city || "",
      roles: active.roles,
      verified: active.verified,
      isAdminSession: Boolean(adminUser),
    },
  });
}

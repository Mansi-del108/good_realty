import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser, destroyAllUserSessions, SESSION_COOKIE } from "@/lib/auth";
import { readStore } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const cookieStore = await cookies();
  const currentToken = cookieStore.get(SESSION_COOKIE)?.value;
  const store = await readStore();
  const sessions = store.sessions
    .filter((s) => s.userId === user.id && new Date(s.expiresAt).getTime() > Date.now())
    .map((s) => ({
      id: s.id || s.token.slice(0, 8),
      scope: s.scope || "app",
      userAgent: s.userAgent || "Browser session",
      ipAddress: s.ipAddress || "127.0.0.1",
      createdAt: s.createdAt || null,
      expiresAt: s.expiresAt,
      current: s.token === currentToken,
    }));
  return NextResponse.json({ code: "OK", data: sessions });
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  await destroyAllUserSessions(user.id);
  return NextResponse.json({ code: "OK", message: "Signed out across all devices." });
}

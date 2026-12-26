import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, destroyAllUserSessions } from "@/lib/auth";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const store = await readStore();
  const record = store.users.find((u) => u.id === user.id);
  if (!record) return NextResponse.json({ code: "NOT_FOUND", message: "User not found." }, { status: 404 });
  const now = new Date();
  const deleteAfter = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  record.deletionRequestedAt = now.toISOString();
  record.deleteAfter = deleteAfter;
  record.suspended = true;
  appendAuditLog(store, {
    actorId: user.id,
    action: "ACCOUNT_DELETION_REQUESTED",
    targetType: "user",
    targetId: user.id,
    details: `30-day DPDP grace period until ${deleteAfter}`,
  });
  await writeStore(store);
  await destroyAllUserSessions(user.id);
  return NextResponse.json({
    code: "OK",
    message: `Account deletion scheduled for ${deleteAfter}. All sessions signed out.`,
    data: { deleteAfter },
  });
}

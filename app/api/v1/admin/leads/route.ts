import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  if (!(await requireRole(["admin"]))) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Forbidden" }, { status: 403 });
  }
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: { enquiries: store.enquiries, viewings: store.viewings } });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Forbidden" }, { status: 403 });
  const parsed = z
    .object({
      id: z.string(),
      kind: z.enum(["enquiries", "viewings"]),
      status: z.enum(["NEW", "CONTACTED", "IN_PROGRESS", "VISIT_DONE", "REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED", "CLOSED"]),
      advisorId: z.string().optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid update" }, { status: 400 });
  const store = await readStore();
  const item = store[parsed.data.kind].find((x) => x.id === parsed.data.id);
  if (!item) return NextResponse.json({ code: "NOT_FOUND", message: "Not found" }, { status: 404 });
  if (
    parsed.data.advisorId &&
    !store.users.some((u) => u.id === parsed.data.advisorId && u.roles.includes("admin") && !u.suspended)
  ) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid advisor" }, { status: 400 });
  }
  item.status = parsed.data.status;
  Object.assign(item, { advisorId: parsed.data.advisorId || "" });
  if ("firstResponseAt" in item && !item.firstResponseAt) {
    item.firstResponseAt = new Date().toISOString();
  }
  appendAuditLog(store, {
    actorId: admin.id,
    action: "LEAD_UPDATED",
    targetType: parsed.data.kind,
    targetId: item.id,
    details: JSON.stringify(parsed.data),
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

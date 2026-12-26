import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { readStore, writeStore, uid, appendAuditLog } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({
    code: "OK",
    data: { launchBriefs: store.launchBriefs || [], events: store.events || [] },
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const parsed = z
    .discriminatedUnion("kind", [
      z.object({
        kind: z.literal("brief"),
        title: z.string().trim().min(4).max(160),
        summary: z.string().trim().min(10).max(1000),
        city: z.enum(["Gurugram", "Delhi", "Noida"]),
        tag: z.string().trim().min(2).max(40).default("Deal Note"),
      }),
      z.object({
        kind: z.literal("event"),
        title: z.string().trim().min(4).max(160),
        date: z.string().trim().min(4).max(80),
        location: z.string().trim().min(4).max(200),
        description: z.string().trim().min(10).max(1000),
      }),
    ])
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Check content fields." }, { status: 400 });
  }
  const store = await readStore();
  const now = new Date().toISOString();
  if (parsed.data.kind === "brief") {
    store.launchBriefs ??= [];
    const brief = {
      id: uid("brief"),
      title: parsed.data.title,
      summary: parsed.data.summary,
      city: parsed.data.city,
      tag: parsed.data.tag,
      publishedAt: now,
    };
    store.launchBriefs.unshift(brief);
    appendAuditLog(store, {
      actorId: admin.id,
      action: "ADMIN_BRIEF_PUBLISHED",
      targetType: "launch_brief",
      targetId: brief.id,
      details: brief.title,
    });
    await writeStore(store);
    return NextResponse.json({ code: "OK", data: brief }, { status: 201 });
  } else {
    store.events ??= [];
    const evt = {
      id: uid("evt"),
      title: parsed.data.title,
      date: parsed.data.date,
      location: parsed.data.location,
      description: parsed.data.description,
    };
    store.events.unshift(evt);
    appendAuditLog(store, {
      actorId: admin.id,
      action: "ADMIN_EVENT_CREATED",
      targetType: "event",
      targetId: evt.id,
      details: evt.title,
    });
    await writeStore(store);
    return NextResponse.json({ code: "OK", data: evt }, { status: 201 });
  }
}

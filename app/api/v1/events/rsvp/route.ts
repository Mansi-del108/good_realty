import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { readStore, writeStore, uid } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const parsed = z
    .object({ eventId: z.string().min(1), response: z.enum(["attending", "declined"]) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid RSVP." }, { status: 400 });

  const store = await readStore();
  const membership = store.memberships.find((m) => m.userId === user.id && ["ACTIVE", "PAID"].includes(m.status));
  if (!membership) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Active Private Circle membership required." }, { status: 403 });
  }
  if (!store.events?.some((e) => e.id === parsed.data.eventId)) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Event not found." }, { status: 404 });
  }
  store.rsvps ??= [];
  store.rsvps = store.rsvps.filter((r) => !(r.userId === user.id && r.eventId === parsed.data.eventId));
  const rsvp = {
    id: uid("rsvp"),
    eventId: parsed.data.eventId,
    userId: user.id,
    response: parsed.data.response,
    createdAt: new Date().toISOString(),
  };
  store.rsvps.push(rsvp);
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: rsvp }, { status: 201 });
}

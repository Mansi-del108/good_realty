import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { readStore, writeStore, uid } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const store = await readStore();
  return NextResponse.json({
    code: "OK",
    data: store.savedSearches.filter((s) => s.userId === user.id),
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const parsed = z
    .object({
      name: z.string().trim().max(100).optional(),
      query: z.string().max(500),
      frequency: z.enum(["instant", "daily", "weekly", "off"]).default("daily"),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid saved search payload." }, { status: 400 });
  }
  const store = await readStore();
  const existing = store.savedSearches.find((s) => s.userId === user.id && s.query === parsed.data.query);
  if (existing) {
    existing.frequency = parsed.data.frequency;
    if (parsed.data.name) existing.name = parsed.data.name;
    await writeStore(store);
    return NextResponse.json({ code: "OK", data: existing });
  }
  const entry = {
    id: uid("search"),
    userId: user.id,
    name: parsed.data.name || parsed.data.query || "All NCR Residences",
    query: parsed.data.query,
    frequency: parsed.data.frequency,
    createdAt: new Date().toISOString(),
  };
  store.savedSearches.push(entry);
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: entry }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  const store = await readStore();
  store.savedSearches = store.savedSearches.filter((s) => !(s.userId === user.id && s.id === id));
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

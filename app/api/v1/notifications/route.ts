import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { readStore, writeStore } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const store = await readStore();
  const list = (store.notifications || [])
    .filter((n) => n.userId === user.id && n.channel === "in_app")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const preferences = store.notificationPreferences?.find((p) => p.userId === user.id) ?? {
    userId: user.id,
    emailEnabled: true,
    whatsappEnabled: true,
    smsEnabled: true,
    savedSearchFrequency: "daily",
    updatedAt: new Date().toISOString(),
  };
  return NextResponse.json({ code: "OK", data: { notifications: list, preferences } });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const parsed = z
    .object({
      markReadId: z.string().optional(),
      markAllRead: z.boolean().optional(),
      preferences: z
        .object({
          emailEnabled: z.boolean(),
          whatsappEnabled: z.boolean(),
          smsEnabled: z.boolean(),
          savedSearchFrequency: z.enum(["instant", "daily", "weekly", "off"]),
        })
        .optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid request." }, { status: 400 });

  const store = await readStore();
  const now = new Date().toISOString();
  if (parsed.data.markAllRead) {
    for (const n of store.notifications || []) {
      if (n.userId === user.id && !n.readAt) n.readAt = now;
    }
  } else if (parsed.data.markReadId) {
    const item = (store.notifications || []).find((n) => n.id === parsed.data.markReadId && n.userId === user.id);
    if (item) item.readAt = now;
  }
  if (parsed.data.preferences) {
    store.notificationPreferences ??= [];
    store.notificationPreferences = store.notificationPreferences.filter((p) => p.userId !== user.id);
    store.notificationPreferences.push({
      userId: user.id,
      ...parsed.data.preferences,
      updatedAt: now,
    });
  }
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

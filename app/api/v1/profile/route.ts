import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { readStore, writeStore } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required" }, { status: 401 });
  return NextResponse.json({
    code: "OK",
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      city: user.city || "",
      roles: user.roles,
      verified: user.verified,
      deletionRequestedAt: user.deletionRequestedAt || null,
      deleteAfter: user.deleteAfter || null,
    },
  });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required" }, { status: 401 });
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(100),
      phone: z.string().regex(/^[6-9]\d{9}$/),
      city: z.string().trim().max(80).optional(),
    })
    .strict()
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Enter a valid name and phone" }, { status: 400 });
  const store = await readStore();
  if (store.users.some((u) => u.id !== user.id && u.phone === parsed.data.phone && !u.deletedAt)) {
    return NextResponse.json({ code: "CONFLICT", message: "Phone already in use" }, { status: 409 });
  }
  const record = store.users.find((u) => u.id === user.id)!;
  Object.assign(record, parsed.data);
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

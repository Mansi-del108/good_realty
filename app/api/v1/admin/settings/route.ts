import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const store = await readStore();
  return NextResponse.json({ code: "OK", data: store.platformSettings });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const parsed = z
    .object({
      minPriceInr: z.number().int().min(50000000).optional(), // Floor can never go below ₹5 Cr
      minListingPhotos: z.number().int().min(8).max(30).optional(),
      slaResponseHours: z.number().int().min(1).max(72).optional(),
      maintenanceMode: z.boolean().optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Settings invalid (minimum price cannot go below ₹5 Cr or 8 photos)." },
      { status: 400 }
    );
  }
  const store = await readStore();
  store.platformSettings = {
    ...(store.platformSettings || {
      minPriceInr: 50000000,
      minListingPhotos: 8,
      slaResponseHours: 2,
      launchCities: ["Gurugram", "Delhi", "Noida"],
      maintenanceMode: false,
    }),
    ...parsed.data,
  };
  appendAuditLog(store, {
    actorId: admin.id,
    action: "PLATFORM_SETTINGS_UPDATED",
    targetType: "settings",
    targetId: "platform",
    details: JSON.stringify(parsed.data),
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: store.platformSettings });
}

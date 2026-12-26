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
    data: {
      privateListings: store.listings.filter((l) => l.privateListing && !l.deletedAt),
      activeMembers: store.memberships.filter((m) => ["ACTIVE", "PAID"].includes(m.status)),
      grants: store.privateAccess || [],
    },
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireRole(["admin"]);
  if (!admin) return NextResponse.json({ code: "FORBIDDEN", message: "Administrator access required." }, { status: 403 });
  const parsed = z
    .object({
      membershipId: z.string().min(1),
      listingId: z.string().min(1),
      status: z.enum(["granted", "revoked"]),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid private access request." }, { status: 400 });
  }
  const store = await readStore();
  const membership = store.memberships.find((m) => m.id === parsed.data.membershipId);
  const listing = store.listings.find((l) => l.id === parsed.data.listingId && l.privateListing && !l.deletedAt);
  if (!membership || !listing) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Membership or private listing not found." }, { status: 404 });
  }
  store.privateAccess ??= [];
  store.privateAccess = store.privateAccess.filter(
    (pa) => !(pa.membershipId === membership.id && pa.listingId === listing.id)
  );
  const grant = {
    id: uid("pa"),
    membershipId: membership.id,
    userId: membership.userId,
    listingId: listing.id,
    status: parsed.data.status,
    createdAt: new Date().toISOString(),
  };
  store.privateAccess.push(grant);
  appendAuditLog(store, {
    actorId: admin.id,
    action: `PRIVATE_ACCESS_${parsed.data.status.toUpperCase()}`,
    targetType: "private_access",
    targetId: listing.id,
    details: `Membership ${membership.id} (${membership.userId})`,
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: grant });
}

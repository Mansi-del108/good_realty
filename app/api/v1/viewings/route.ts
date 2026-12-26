import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";
import { dispatchNotification, notifyAllAdmins } from "@/lib/services/notifications";

const schema = z.object({
  listingId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  viewingType: z.enum(["in_person", "video"]).default("in_person"),
  preferredAt: z.string().trim().max(80).optional(),
  details: z.string().trim().min(3).max(2000),
  consent: z.literal(true),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const rl = checkRateLimit(`viewing:${getClientIp(request)}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Too many requests." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Please check the viewing details.", errors: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const store = await readStore();
  const listing = store.listings.find(
    (item) => (item.id === parsed.data.listingId || item.slug === parsed.data.listingId) && !item.deletedAt
  );
  if (!listing || listing.status !== "LIVE") {
    return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
  }
  const user = await getSessionUser();
  if (listing.privateListing) {
    const activeMembership =
      user && store.memberships.find((m) => m.userId === user.id && ["ACTIVE", "PAID"].includes(m.status));
    const hasGrant =
      activeMembership &&
      (store.privateAccess || []).some(
        (pa) => pa.membershipId === activeMembership.id && pa.listingId === listing.id && pa.status === "granted"
      );
    if (!hasGrant) {
      return NextResponse.json({ code: "NOT_FOUND", message: "Listing not found." }, { status: 404 });
    }
  }
  const now = new Date().toISOString();
  const viewing = {
    id: uid("viewing"),
    listingId: listing.id,
    buyerId: user?.id ?? null,
    name: parsed.data.name,
    phone: parsed.data.phone,
    viewingType: parsed.data.viewingType,
    preferredAt: parsed.data.preferredAt || "",
    details: parsed.data.details,
    status: "REQUESTED",
    createdAt: now,
    updatedAt: now,
  };
  store.viewings.push(viewing);

  const lister = store.users.find((u) => u.id === listing.ownerId);
  if (lister) {
    await dispatchNotification(
      {
        userId: lister.id,
        eventType: "NEW_VIEWING_REQUEST",
        title: `New ${parsed.data.viewingType === "video" ? "video" : "private"} viewing request`,
        body: `${parsed.data.name} requested a viewing for ${listing.title}: ${parsed.data.details}`,
        email: lister.email.includes("@") ? lister.email : undefined,
        phone: lister.phone,
        link: "/seller#activity",
      },
      store
    );
  }
  await notifyAllAdmins(
    {
      eventType: "NEW_VIEWING_REQUEST",
      title: `Viewing requested: ${listing.title}`,
      body: `${parsed.data.name} requested a ${parsed.data.viewingType} viewing.`,
      link: "/admin#leads",
    },
    store
  );
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: viewing }, { status: 201 });
}

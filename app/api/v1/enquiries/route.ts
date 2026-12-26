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
  email: z.string().email().max(254).optional().or(z.literal("")),
  budget: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  message: z.string().trim().max(2000).default(""),
  utmSource: z.string().trim().max(80).optional(),
  consent: z.literal(true),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const rl = checkRateLimit(`enquiry:${getClientIp(request)}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", message: "Too many enquiries sent. Please try shortly." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Please check your enquiry details.", errors: parsed.error.flatten() },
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
  const enquiry = {
    id: uid("enquiry"),
    listingId: listing.id,
    buyerId: user?.id ?? null,
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email ?? "",
    budget: parsed.data.budget,
    timeline: parsed.data.timeline,
    message: parsed.data.message,
    status: "NEW",
    utmSource: parsed.data.utmSource || "direct",
    source: "public",
    createdAt: now,
  };
  store.enquiries.push(enquiry);

  const lister = store.users.find((u) => u.id === listing.ownerId);
  if (lister) {
    await dispatchNotification(
      {
        userId: lister.id,
        eventType: "NEW_ENQUIRY",
        title: `New enquiry on ${listing.title}`,
        body: `${parsed.data.name} (+91${parsed.data.phone}) enquired about ${listing.title}.`,
        email: lister.email.includes("@") ? lister.email : undefined,
        phone: lister.phone,
        link: "/seller#activity",
      },
      store
    );
  }
  await notifyAllAdmins(
    {
      eventType: "NEW_ENQUIRY",
      title: `Enquiry received: ${listing.title}`,
      body: `${parsed.data.name} enquired on ${listing.title} (${listing.city}).`,
      link: "/admin#leads",
    },
    store
  );
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: enquiry }, { status: 201 });
}

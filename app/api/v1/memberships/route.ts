import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification, notifyAllAdmins } from "@/lib/services/notifications";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const store = await readStore();
  const membership = store.memberships.find((m) => m.userId === user.id) || null;
  const rm = membership?.relationshipManagerId
    ? store.users.find((u) => u.id === membership.relationshipManagerId)
    : null;
  return NextResponse.json({
    code: "OK",
    data: {
      membership,
      relationshipManager: rm ? { name: rm.name, phone: rm.phone, email: rm.email } : null,
      launchBriefs: membership && ["ACTIVE", "PAID"].includes(membership.status) ? store.launchBriefs || [] : [],
      events: membership && ["ACTIVE", "PAID"].includes(membership.status) ? store.events || [] : [],
      rsvps: (store.rsvps || []).filter((r) => r.userId === user.id),
    },
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to apply." }, { status: 401 });
  const parsed = z
    .object({
      tier: z.string().min(1).max(50),
      budget: z.string().min(1).max(100),
      cities: z.array(z.string()).min(1),
      purpose: z.string().max(500).default(""),
      timeline: z.string().max(100).default(""),
      referralSource: z.string().max(120).default(""),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Please complete the membership application." }, { status: 400 });
  }
  const store = await readStore();
  const now = new Date().toISOString();
  store.memberships = store.memberships.filter((item) => item.userId !== user.id);
  const record = {
    id: uid("membership"),
    userId: user.id,
    tier: parsed.data.tier,
    status: "APPLICATION",
    budget: parsed.data.budget,
    cities: parsed.data.cities,
    purpose: parsed.data.purpose,
    timeline: parsed.data.timeline,
    referralSource: parsed.data.referralSource,
    renewalDate: null,
    createdAt: now,
    updatedAt: now,
  };
  store.memberships.push(record);
  await dispatchNotification(
    {
      userId: user.id,
      eventType: "MEMBERSHIP_APPLICATION_RECEIVED",
      title: "Private Circle application received",
      body: `We have received your application for ${parsed.data.tier}. An advisor will reach out shortly.`,
      email: user.email.includes("@") ? user.email : undefined,
      phone: user.phone,
      link: "/private-circle",
    },
    store
  );
  await notifyAllAdmins(
    {
      eventType: "MEMBERSHIP_APPLICATION_RECEIVED",
      title: `New Private Circle application: ${user.name}`,
      body: `${user.name} applied for ${parsed.data.tier} (${parsed.data.budget}).`,
      link: "/admin#memberships",
    },
    store
  );
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: record }, { status: 201 });
}

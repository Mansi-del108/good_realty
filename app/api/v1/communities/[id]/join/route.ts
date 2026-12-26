import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore, uid } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in to request membership." }, { status: 401 });

  const { id } = await params;
  const store = await readStore();
  const community = (store.communities || []).find((c) => c.id === id);
  if (!community) return NextResponse.json({ code: "NOT_FOUND", message: "Community not found." }, { status: 404 });
  if (community.ownerId === user.id) {
    return NextResponse.json({ code: "INVALID_ACTION", message: "You already own this community." }, { status: 400 });
  }

  store.communityMembers ??= [];
  const existing = store.communityMembers.find((m) => m.communityId === id && m.buyerId === user.id);
  if (existing && (existing.status === "PENDING" || existing.status === "APPROVED")) {
    return NextResponse.json(
      { code: "CONFLICT", message: `You already have a ${existing.status.toLowerCase()} membership for this community.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const member = existing
    ? Object.assign(existing, { status: "PENDING" as const, reason: "", updatedAt: now })
    : {
        id: uid("cmem"),
        communityId: id,
        buyerId: user.id,
        status: "PENDING" as const,
        reason: "",
        createdAt: now,
        updatedAt: now,
      };
  if (!existing) store.communityMembers.push(member);

  const owner = store.users.find((u) => u.id === community.ownerId);
  if (owner) {
    await dispatchNotification(
      {
        userId: owner.id,
        eventType: "COMMUNITY_JOIN_REQUEST",
        title: `New join request for ${community.name}`,
        body: `${user.name} requested to join your Private Circle "${community.name}".`,
        email: owner.email.includes("@") ? owner.email : undefined,
        phone: owner.phone,
        link: "/seller#communities",
      },
      store
    );
  }

  await writeStore(store);
  return NextResponse.json({ code: "OK", data: member }, { status: 201 });
}

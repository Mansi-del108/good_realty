import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = await readStore();
  const community = (store.communities || []).find((c) => c.id === id || c.slug === id);
  if (!community) return NextResponse.json({ code: "NOT_FOUND", message: "Community not found." }, { status: 404 });

  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  const isOwner = Boolean(user && community.ownerId === user.id);
  const isAdmin = Boolean(user && user.roles.includes("admin"));
  const membership = user
    ? (store.communityMembers || []).find((m) => m.communityId === community.id && m.buyerId === user.id)
    : null;
  const isApprovedMember = membership?.status === "APPROVED";

  if (!isOwner && !isAdmin && !isApprovedMember) {
    return NextResponse.json(
      {
        code: "FORBIDDEN",
        message: "Private community content is restricted to approved members.",
        publicInfo: {
          id: community.id,
          name: community.name,
          slug: community.slug,
          description: community.description,
          coverImage: community.coverImage || null,
          myStatus: membership?.status || null,
        },
      },
      { status: 403 }
    );
  }

  const members = (store.communityMembers || [])
    .filter((m) => m.communityId === community.id)
    .map((m) => {
      const buyer = store.users.find((u) => u.id === m.buyerId);
      return {
        id: m.id,
        buyerId: m.buyerId,
        buyerName: buyer?.name || "Member",
        buyerEmail: isOwner || isAdmin ? buyer?.email || "" : undefined,
        status: m.status,
        reason: m.reason || "",
        createdAt: m.createdAt,
      };
    });

  return NextResponse.json({
    code: "OK",
    data: {
      ...community,
      members: isOwner || isAdmin ? members : members.filter((m) => m.status === "APPROVED"),
    },
  });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await params;
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });

  const store = await readStore();
  const community = (store.communities || []).find((c) => c.id === id);
  if (!community) return NextResponse.json({ code: "NOT_FOUND", message: "Community not found." }, { status: 404 });
  if (community.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only the community owner can manage this community." }, { status: 403 });
  }

  const parsed = z
    .object({
      name: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().min(10).max(2000).optional(),
      coverImage: z.string().url().optional().or(z.literal("")),
      privateNotes: z.string().trim().max(4000).optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid community update." }, { status: 400 });

  Object.assign(community, parsed.data, { updatedAt: new Date().toISOString() });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: community });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await params;
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });

  const store = await readStore();
  const community = (store.communities || []).find((c) => c.id === id);
  if (!community) return NextResponse.json({ code: "NOT_FOUND", message: "Community not found." }, { status: 404 });
  if (community.ownerId !== user.id && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only the community owner or admin can delete this community." }, { status: 403 });
  }

  store.communities = (store.communities || []).filter((c) => c.id !== id);
  store.communityMembers = (store.communityMembers || []).filter((m) => m.communityId !== id);
  appendAuditLog(store, {
    actorId: user.id,
    action: "COMMUNITY_DELETED",
    targetType: "community",
    targetId: id,
    details: community.name,
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK" });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid, appendAuditLog } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { slugifyListingTitle } from "@/lib/listing-schema";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const store = await readStore();
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  const communities = (store.communities || []).map((c) => {
    const owner = store.users.find((u) => u.id === c.ownerId);
    const approvedCount = (store.communityMembers || []).filter(
      (m) => m.communityId === c.id && m.status === "APPROVED"
    ).length;
    const myMembership = user
      ? (store.communityMembers || []).find((m) => m.communityId === c.id && m.buyerId === user.id)
      : null;

    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      coverImage: c.coverImage || null,
      ownerName: owner?.name || "Property Owner",
      isOwner: Boolean(user && c.ownerId === user.id),
      approvedMemberCount: approvedCount,
      myStatus: myMembership?.status || null,
      createdAt: c.createdAt,
    };
  });
  return NextResponse.json({ code: "OK", data: communities });
}

const createSchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  coverImage: z.string().url().optional().or(z.literal("")),
  privateNotes: z.string().trim().max(4000).default(""),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user || (!user.roles.includes("lister") && !user.roles.includes("admin"))) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Only property owners/listers can create communities." }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Check community name and description." }, { status: 400 });
  }
  const store = await readStore();
  const id = uid("comm");
  const now = new Date().toISOString();
  const community = {
    id,
    ownerId: user.id,
    name: parsed.data.name,
    slug: slugifyListingTitle(parsed.data.name, id.slice(-6)),
    description: parsed.data.description,
    coverImage: parsed.data.coverImage || undefined,
    privateNotes: parsed.data.privateNotes,
    createdAt: now,
    updatedAt: now,
  };
  store.communities ??= [];
  store.communities.push(community);
  appendAuditLog(store, {
    actorId: user.id,
    action: "COMMUNITY_CREATED",
    targetType: "community",
    targetId: community.id,
    details: community.name,
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: community }, { status: 201 });
}

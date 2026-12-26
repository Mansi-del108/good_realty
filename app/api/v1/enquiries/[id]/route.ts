import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { getSessionUser, getAdminSessionUser } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";
import { dispatchNotification } from "@/lib/services/notifications";

const schema = z.object({
  status: z.enum(["NEW", "CONTACTED", "VISIT_DONE", "CLOSED"]),
  replyNote: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ code: "CSRF_FORBIDDEN", message: "Invalid request origin." }, { status: 403 });
  }
  const user = (await getSessionUser()) ?? (await getAdminSessionUser());
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid enquiry update." }, { status: 400 });
  }
  const store = await readStore();
  const enquiry = store.enquiries.find((e) => e.id === id);
  if (!enquiry) return NextResponse.json({ code: "NOT_FOUND", message: "Enquiry not found." }, { status: 404 });
  const listing = store.listings.find((l) => l.id === enquiry.listingId);
  const isOwner = listing && listing.ownerId === user.id;
  if (!isOwner && !user.roles.includes("admin")) {
    return NextResponse.json({ code: "FORBIDDEN", message: "Not authorized to update this enquiry." }, { status: 403 });
  }
  enquiry.status = parsed.data.status;
  if (parsed.data.replyNote !== undefined) enquiry.replyNote = parsed.data.replyNote;
  enquiry.firstResponseAt ||= new Date().toISOString();

  if (enquiry.buyerId) {
    await dispatchNotification(
      {
        userId: enquiry.buyerId,
        eventType: "ENQUIRY_UPDATED",
        title: `Update on your enquiry for ${listing?.title || "residence"}`,
        body: `Status updated to ${parsed.data.status}${parsed.data.replyNote ? `: ${parsed.data.replyNote}` : "."}`,
        link: "/buyer#activity",
      },
      store
    );
  }
  appendAuditLog(store, {
    actorId: user.id,
    action: "ENQUIRY_STATUS_UPDATED",
    targetType: "enquiry",
    targetId: enquiry.id,
    details: JSON.stringify(parsed.data),
  });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: enquiry });
}

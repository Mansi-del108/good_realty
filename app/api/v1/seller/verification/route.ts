import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readStore, writeStore, uid } from "@/lib/store";
import { requireRole } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const seller = await requireRole(["lister", "admin"]);
  if (!seller) return NextResponse.json({ code: "FORBIDDEN", message: "Seller access is required." }, { status: 403 });
  const parsed = z.object({ kind: z.enum(["owner", "broker"]), reraId: z.string().max(100).default(""), documents: z.array(z.string()).min(1).max(10) }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ code: "VALIDATION_ERROR", message: "Add verification documents." }, { status: 400 });
  const store = await readStore();
  if (!parsed.data.documents.every(url => store.media?.some(m => m.ownerId === seller.id && m.purpose === "verification" && url === "/api/v1/media/" + m.id))) return NextResponse.json({ message: "Upload your verification documents first." }, { status: 400 });
  store.verifications.push({ id: uid("verification"), userId: seller.id, kind: parsed.data.kind, reraId: parsed.data.reraId, documents: parsed.data.documents, status: "PENDING", reason: "" });
  await writeStore(store);
  return NextResponse.json({ code: "OK", data: { status: "PENDING" } }, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { readStore, writeStore, uid } from "@/lib/store";
import { deleteMedia, writeMedia } from "@/lib/media-storage";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const user = await requireRole(["lister", "admin"]);
  if (!user) return NextResponse.json({ message: "Seller access required" }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size > 25 * 1024 * 1024 || !file.size) return NextResponse.json({ message: "Choose a file up to 25 MB" }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = bytes.subarray(0,3).equals(Buffer.from([255,216,255])) ? "image/jpeg" :
    bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png" :
    bytes.subarray(0,5).toString() === "%PDF-" ? "application/pdf" :
    bytes.subarray(4,8).toString() === "ftyp" ? "video/mp4" : "";
  if (!type || type !== file.type) return NextResponse.json({ message: "Use JPEG, PNG, PDF or MP4 files" }, { status: 400 });
  const id = uid("media");
  const store = await readStore();
  (store.media ??= []).push({ id, ownerId: user.id, type, name: file.name, purpose: form?.get("purpose") === "verification" ? "verification" : "listing" });
  await writeMedia(id, bytes, type);
  try {
    await writeStore(store);
  } catch (error) {
    try {
      await deleteMedia(id);
    } catch (cleanupError) {
      console.error("Failed to roll back an unregistered media upload.", cleanupError);
    }
    throw error;
  }
  return NextResponse.json({ url: "/api/v1/media/" + id }, { status: 201 });
}

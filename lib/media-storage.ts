import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createSupabaseAdminClient } from "./supabase/admin";

const mediaBucket = "good-realty-media";

function isProduction() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

function getMediaPath(id: string) {
  if (!/^media-[a-f0-9-]+$/.test(id)) {
    throw new Error("Invalid media identifier.");
  }
  return path.join(process.cwd(), ".data", "media", id);
}

function getStorageClient() {
  const client = createSupabaseAdminClient();
  if (!client) {
    throw new Error("Production media storage requires SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  return client;
}

function isMissingLocalFile(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export async function writeMedia(id: string, bytes: Buffer, contentType: string): Promise<void> {
  if (isProduction()) {
    const { error } = await getStorageClient()
      .storage.from(mediaBucket)
      .upload(id, bytes, { contentType, upsert: false });
    if (error) {
      throw new Error(`Failed to upload media to Supabase Storage: ${error.message}`);
    }
    return;
  }

  const filePath = getMediaPath(id);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx" });
}

export async function readMedia(id: string): Promise<Uint8Array | null> {
  if (isProduction()) {
    const { data, error } = await getStorageClient().storage.from(mediaBucket).download(id);
    if (error) {
      if (error.statusCode === "404") return null;
      throw new Error(`Failed to read media from Supabase Storage: ${error.message}`);
    }
    if (!data) return null;
    return new Uint8Array(await data.arrayBuffer());
  }

  try {
    return new Uint8Array(await readFile(getMediaPath(id)));
  } catch (error) {
    if (isMissingLocalFile(error)) return null;
    throw error;
  }
}

export async function deleteMedia(id: string): Promise<void> {
  if (isProduction()) {
    const { error } = await getStorageClient().storage.from(mediaBucket).remove([id]);
    if (error) {
      throw new Error(`Failed to remove media from Supabase Storage: ${error.message}`);
    }
    return;
  }

  try {
    await unlink(getMediaPath(id));
  } catch (error) {
    if (isMissingLocalFile(error)) return;
    throw error;
  }
}

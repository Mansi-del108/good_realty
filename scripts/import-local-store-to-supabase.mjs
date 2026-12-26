import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const table = "good_realty_app_state";
const bucket = "good-realty-media";
const storePath = path.resolve(process.argv[2] || ".data/store.json");
const mediaDirectory = path.resolve(path.dirname(storePath), "media");
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY before importing the local store.");
}

const client = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const state = JSON.parse(await readFile(storePath, "utf8"));
const { data: existing, error: lookupError } = await client
  .from(table)
  .select("id")
  .eq("id", "primary")
  .maybeSingle();

if (lookupError) {
  throw new Error(`Could not inspect the Supabase application state: ${lookupError.message}`);
}
if (existing) {
  throw new Error("Supabase already has application state; refusing to overwrite it.");
}

const media = state.media ?? [];
const mediaFiles = await Promise.all(
  media.map(async (item) => {
    if (typeof item.id !== "string" || !/^media-[a-f0-9-]+$/.test(item.id)) {
      throw new Error("The local store contains an invalid media identifier.");
    }
    return {
      id: item.id,
      type: item.type,
      bytes: await readFile(path.join(mediaDirectory, item.id)),
    };
  })
);

const uploaded = [];
for (const item of mediaFiles) {
  const { error } = await client.storage.from(bucket).upload(item.id, item.bytes, {
    contentType: item.type,
    upsert: true,
  });
  if (error) {
    if (uploaded.length) {
      const { error: cleanupError } = await client.storage.from(bucket).remove(uploaded);
      if (cleanupError) {
        console.error(`Could not clean up partially imported media: ${cleanupError.message}`);
      }
    }
    throw new Error(`Could not import media ${item.id}: ${error.message}`);
  }
  uploaded.push(item.id);
}

const { error: insertError } = await client.from(table).insert({
  id: "primary",
  state,
  version: 1,
  updated_at: new Date().toISOString(),
});
if (insertError) {
  if (uploaded.length) {
    const { error: cleanupError } = await client.storage.from(bucket).remove(uploaded);
    if (cleanupError) {
      console.error(`Could not clean up imported media after the state insert failed: ${cleanupError.message}`);
    }
  }
  throw new Error(`Could not import the local application state: ${insertError.message}`);
}

console.log(`Imported application state and ${uploaded.length} media file(s) into Supabase.`);

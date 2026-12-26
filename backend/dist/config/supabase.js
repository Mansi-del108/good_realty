import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";
export function getSupabaseAdmin() {
    if (!env.supabaseUrl || !env.supabaseSecretKey)
        return null;
    return createClient(env.supabaseUrl, env.supabaseSecretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
}
export function getSupabasePublic() {
    if (!env.supabaseUrl || !env.supabasePublishableKey)
        return null;
    return createClient(env.supabaseUrl, env.supabasePublishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
}

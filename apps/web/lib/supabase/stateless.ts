import "server-only";
import type { Database } from "@weiss-cloud/db";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";

/**
 * A client without the current user's cookies. Used to send magic links to *other* people
 * (invitations): the implicit flow returns tokens in the URL hash, handled by /auth/complete.
 */
export function createStatelessClient() {
  const { url, key } = supabaseEnv();
  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, flowType: "implicit" },
  });
}

import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@weiss-cloud/db";
import { supabaseEnv } from "@/lib/env";

/** Service-role client. Bypasses RLS: only use after explicit authorization checks. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY fehlt (nur serverseitig setzen).");
  return createClient<Database>(supabaseEnv().url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

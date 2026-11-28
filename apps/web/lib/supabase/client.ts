import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@weiss-cloud/db";
import { supabaseEnv } from "@/lib/env";

export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient<Database>(url, key);
}

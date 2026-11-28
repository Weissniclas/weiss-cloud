"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";

export async function revokeDevice(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("sync_devices").update({ revoked_at: new Date().toISOString() }).eq("id", String(fd.get("id")));
  refresh();
}

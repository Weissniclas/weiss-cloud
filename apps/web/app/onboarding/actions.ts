"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type OnboardingState = { error?: string };

export async function createOrganization(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Bitte einen Namen mit mindestens 2 Zeichen eingeben." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", { _name: name });
  if (error) return { error: error.message };
  redirect("/cockpit");
}

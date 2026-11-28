"use server";

import { refresh } from "next/cache";
import { requireAdmin, requireSession } from "@/lib/session";
import { createStatelessClient } from "@/lib/supabase/stateless";
import { appOrigin } from "@/lib/origin";
import { fail, str, type ActionResult } from "@/lib/form";
import { deliverablesFromForm } from "@/lib/deliverables";
import { parseEuroToCents } from "@/lib/format";
import type { MemberRole } from "@/lib/types";

const INVITABLE: MemberRole[] = ["admin", "member", "freelancer"];

export async function inviteMember(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const email = (str(fd, "email") ?? "").toLowerCase();
  const role = (str(fd, "role") ?? "member") as MemberRole;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Bitte eine gültige E-Mail-Adresse eingeben." };
  if (!INVITABLE.includes(role)) return { error: "Ungültige Rolle." };
  if (role === "admin" && s.role !== "owner") return { error: "Nur der Owner kann Admins einladen." };

  const { error } = await s.supabase
    .from("invitations")
    .upsert({ org_id: s.orgId, email, role, invited_by: s.userId, accepted_at: null }, { onConflict: "org_id,email" });
  if (error) return fail(error);

  const origin = await appOrigin();
  const { error: mailError } = await createStatelessClient().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=/cockpit` },
  });
  refresh();
  if (mailError) return { ok: true, message: `Einladung gespeichert, aber die E-Mail ging nicht raus (${mailError.message}). ${email} kann sich einfach selbst unter /login anmelden.` };
  return { ok: true, message: `Einladung an ${email} verschickt.` };
}

export async function revokeInvitation(fd: FormData) {
  const s = await requireAdmin();
  await s.supabase.from("invitations").delete().eq("id", String(fd.get("id"))).eq("org_id", s.orgId);
  refresh();
}

export async function changeRole(fd: FormData) {
  const s = await requireAdmin();
  const role = String(fd.get("role")) as MemberRole;
  if (!INVITABLE.includes(role)) return;
  if (role === "admin" && s.role !== "owner") return;
  await s.supabase.from("memberships").update({ role }).eq("org_id", s.orgId).eq("user_id", String(fd.get("user_id")));
  refresh();
}

export async function removeMember(fd: FormData) {
  const s = await requireAdmin();
  await s.supabase.from("memberships").delete().eq("org_id", s.orgId).eq("user_id", String(fd.get("user_id")));
  refresh();
}

export async function updateProfile(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const { error } = await s.supabase.from("profiles").update({ full_name: str(fd, "full_name") }).eq("id", s.userId);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Gespeichert." };
}

export async function renameOrganization(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const name = str(fd, "name");
  if (!name || name.length < 2) return { error: "Bitte einen Namen eingeben." };
  const { error } = await s.supabase.from("organizations").update({ name }).eq("id", s.orgId);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Gespeichert." };
}

// --- Packages -------------------------------------------------------------

function packageFromForm(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    monthly_price_cents: parseEuroToCents(fd.get("price")) ?? 0,
    deliverables: deliverablesFromForm(fd),
    active: fd.get("active") !== "off",
  };
}

export async function savePackage(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireAdmin();
  const { name, ...rest } = packageFromForm(fd);
  if (!name) return { error: "Bitte einen Namen eingeben." };
  const values = { ...rest, name };
  const id = str(fd, "id");
  const { error } = id
    ? await s.supabase.from("packages").update(values).eq("id", id).eq("org_id", s.orgId)
    : await s.supabase.from("packages").insert({ ...values, org_id: s.orgId });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: id ? "Paket gespeichert." : "Paket angelegt." };
}

export async function togglePackage(fd: FormData) {
  const s = await requireAdmin();
  await s.supabase.from("packages").update({ active: fd.get("active") === "true" }).eq("id", String(fd.get("id"))).eq("org_id", s.orgId);
  refresh();
}

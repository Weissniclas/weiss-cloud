"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import { fail, int, str, type ActionResult } from "@/lib/form";
import { parseEuroToCents } from "@/lib/format";
import { DEAL_STAGES, LEAD_SOURCES, stageLabel } from "@/lib/labels";
import type { DealStage, LeadSource } from "@/lib/types";

const STAGES = DEAL_STAGES.map((s) => s.key);

function dealFields(fd: FormData) {
  const source = (str(fd, "source") ?? "other") as LeadSource;
  const probability = int(fd, "probability");
  return {
    title: str(fd, "title"),
    contact_name: str(fd, "contact_name"),
    contact_email: str(fd, "contact_email")?.toLowerCase() ?? null,
    contact_phone: str(fd, "contact_phone"),
    source: source in LEAD_SOURCES ? source : "other",
    value_cents: parseEuroToCents(fd.get("value")) ?? 0,
    package_id: str(fd, "package_id"),
    expected_close_date: str(fd, "expected_close_date"),
    next_step: str(fd, "next_step"),
    next_step_at: str(fd, "next_step_at"),
    ...(probability != null ? { probability: Math.max(0, Math.min(100, probability)) } : {}),
  };
}

export async function createDeal(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const { title, ...rest } = dealFields(fd);
  if (!title) return { error: "Bitte Firma bzw. Titel eingeben." };
  const fields = { ...rest, title };
  if (!fields.next_step_at) return { error: "Jeder Deal braucht ein Datum für den nächsten Schritt." };
  // Without a value, take the package price.
  if (!fields.value_cents && fields.package_id) {
    const { data: pkg } = await s.supabase.from("packages").select("monthly_price_cents").eq("id", fields.package_id).single();
    if (pkg) fields.value_cents = pkg.monthly_price_cents;
  }
  const { data, error } = await s.supabase.from("deals").insert({ ...fields, org_id: s.orgId, owner_id: s.userId }).select("id").single();
  if (error) return fail(error);
  await logActivity(s, { deal_id: data.id, type: "deal_created", summary: `Lead angelegt (${LEAD_SOURCES[fields.source]})` });
  redirect("/sales");
}

export async function updateDeal(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const id = String(fd.get("id"));
  const { title, ...rest } = dealFields(fd);
  if (!title) return { error: "Bitte Firma bzw. Titel eingeben." };
  const { error } = await s.supabase.from("deals").update({ ...rest, title }).eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Gespeichert." };
}

export async function moveDeal(id: string, stage: DealStage) {
  const s = await requireStaff();
  if (!STAGES.includes(stage) || stage === "won") return { error: "Ungültig" };
  const { data: before } = await s.supabase.from("deals").select("stage").eq("id", id).single();
  if (!before || before.stage === stage) return {};
  const { error } = await s.supabase.from("deals").update({ stage }).eq("id", id);
  if (error) return fail(error);
  await logActivity(s, { deal_id: id, type: "stage_changed", summary: `${stageLabel(before.stage)} → ${stageLabel(stage)}` });
  refresh();
  return {};
}

export async function moveDealForm(fd: FormData) {
  await moveDeal(String(fd.get("id")), String(fd.get("stage")) as DealStage);
}

export async function markLost(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const id = String(fd.get("id"));
  const reason = str(fd, "lost_reason");
  if (!reason) return { error: "Bitte einen Grund angeben, damit wir daraus lernen." };
  const { error } = await s.supabase.from("deals").update({ stage: "lost", lost_reason: reason }).eq("id", id);
  if (error) return fail(error);
  await logActivity(s, { deal_id: id, type: "deal_lost", summary: `Verloren: ${reason}` });
  refresh();
  return { ok: true };
}

export async function reopenDeal(fd: FormData) {
  const s = await requireStaff();
  const id = String(fd.get("id"));
  await s.supabase.from("deals").update({ stage: "contacted", lost_reason: null }).eq("id", id).eq("stage", "lost");
  await logActivity(s, { deal_id: id, type: "deal_reopened", summary: "Deal wieder geöffnet" });
  refresh();
}

export async function winDeal(fd: FormData) {
  const s = await requireStaff();
  const { data: clientId, error } = await s.supabase.rpc("win_deal", { _deal: String(fd.get("id")) });
  if (error) throw new Error(error.message);
  redirect(`/kunden/${clientId}`);
}

export async function completeFollowUp(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const id = String(fd.get("id"));
  const nextStep = str(fd, "next_step");
  const nextAt = str(fd, "next_step_at");
  if (!nextAt) return { error: "Wann ist der nächste Schritt?" };
  const { data: before } = await s.supabase.from("deals").select("next_step").eq("id", id).single();
  const { error } = await s.supabase.from("deals").update({ next_step: nextStep, next_step_at: nextAt }).eq("id", id);
  if (error) return fail(error);
  await logActivity(s, { deal_id: id, type: "follow_up_done", summary: `Erledigt: ${before?.next_step ?? "Follow-up"}` });
  refresh();
  return { ok: true };
}

export async function deleteDeal(fd: FormData) {
  const s = await requireStaff();
  await s.supabase.from("deals").delete().eq("id", String(fd.get("id")));
  redirect("/sales");
}

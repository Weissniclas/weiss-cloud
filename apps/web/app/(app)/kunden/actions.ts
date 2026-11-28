"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireSession, requireStaff } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import { fail, int, list, str, type ActionResult } from "@/lib/form";
import { parseEuroToCents } from "@/lib/format";
import { deliverablesFromForm } from "@/lib/deliverables";
import { CLIENT_STATUS } from "@/lib/labels";
import type { ClientStatus, Deliverables } from "@/lib/types";

const STATUSES = Object.keys(CLIENT_STATUS) as ClientStatus[];
const clientId = (fd: FormData) => String(fd.get("client_id") ?? "");

function clientFields(fd: FormData) {
  const status = (str(fd, "status") ?? "onboarding") as ClientStatus;
  return {
    name: str(fd, "name"),
    status: STATUSES.includes(status) ? status : "onboarding",
    website: str(fd, "website"),
    industry: str(fd, "industry"),
    address: str(fd, "address"),
    vat_id: str(fd, "vat_id"),
  };
}

export async function createClientAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const { name, ...fields } = clientFields(fd);
  if (!name) return { error: "Bitte einen Namen eingeben." };
  const { data, error } = await s.supabase.from("clients").insert({ ...fields, name, org_id: s.orgId }).select("id").single();
  if (error) return fail(error);
  await s.supabase.from("brand_kits").insert({ client_id: data.id, org_id: s.orgId });
  await logActivity(s, { client_id: data.id, type: "client_created", summary: "Kunde angelegt" });
  redirect(`/kunden/${data.id}`);
}

export async function updateClientAction(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const { name, ...rest } = clientFields(fd);
  if (!name) return { error: "Bitte einen Namen eingeben." };
  const fields = { ...rest, name };
  const id = clientId(fd);
  const { data: before } = await s.supabase.from("clients").select("status").eq("id", id).single();
  const { error } = await s.supabase.from("clients").update(fields).eq("id", id);
  if (error) return fail(error);
  if (before && before.status !== fields.status) {
    await logActivity(s, { client_id: id, type: "status_changed", summary: `Status: ${CLIENT_STATUS[before.status as ClientStatus].label} → ${CLIENT_STATUS[fields.status].label}` });
  }
  refresh();
  return { ok: true, message: "Gespeichert." };
}

export async function deleteClientAction(fd: FormData) {
  const s = await requireAdmin();
  await s.supabase.from("clients").delete().eq("id", clientId(fd)).eq("org_id", s.orgId);
  redirect("/kunden");
}

// --- Contacts ---------------------------------------------------------------

export async function addContact(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const name = str(fd, "name");
  if (!name) return { error: "Bitte einen Namen eingeben." };
  const id = clientId(fd);
  const isPrimary = fd.get("is_primary") === "on";
  if (isPrimary) await s.supabase.from("client_contacts").update({ is_primary: false }).eq("client_id", id);
  const { error } = await s.supabase.from("client_contacts").insert({
    org_id: s.orgId, client_id: id, name, position: str(fd, "position"), email: str(fd, "email"), phone: str(fd, "phone"), is_primary: isPrimary,
  });
  if (error) return fail(error);
  refresh();
  return { ok: true };
}

export async function deleteContact(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("client_contacts").delete().eq("id", String(fd.get("id")));
  refresh();
}

// --- Contract -----------------------------------------------------------------

export async function saveContract(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const id = clientId(fd);
  const contractId = str(fd, "contract_id");
  const packageId = str(fd, "package_id");
  const values = {
    package_id: packageId,
    status: (str(fd, "status") ?? "active") as "draft" | "active" | "ended",
    monthly_retainer_cents: parseEuroToCents(fd.get("retainer")) ?? 0,
    start_date: str(fd, "start_date") ?? new Date().toISOString().slice(0, 10),
    end_date: str(fd, "end_date"),
    notice_period_days: int(fd, "notice_period_days"),
    deliverables: deliverablesFromForm(fd),
    notes: str(fd, "notes"),
  };
  // Picking a package without filling details copies its price and deliverables.
  if (packageId && (!values.monthly_retainer_cents || Object.keys(values.deliverables).length === 0)) {
    const { data: pkg } = await s.supabase.from("packages").select("monthly_price_cents, deliverables").eq("id", packageId).single();
    if (pkg) {
      if (!values.monthly_retainer_cents) values.monthly_retainer_cents = pkg.monthly_price_cents;
      if (Object.keys(values.deliverables).length === 0) values.deliverables = pkg.deliverables as Deliverables;
    }
  }
  const { error } = contractId
    ? await s.supabase.from("contracts").update(values).eq("id", contractId)
    : await s.supabase.from("contracts").insert({ ...values, org_id: s.orgId, client_id: id });
  if (error) return fail(error);
  await logActivity(s, { client_id: id, type: "contract_saved", summary: contractId ? "Vertrag aktualisiert" : "Vertrag angelegt" });
  refresh();
  return { ok: true, message: "Vertrag gespeichert." };
}

// --- Brand kit ------------------------------------------------------------------

export async function saveBrandKit(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const id = clientId(fd);
  const { error } = await s.supabase.from("brand_kits").upsert({
    client_id: id,
    org_id: s.orgId,
    colors: list(fd, "colors"),
    fonts: list(fd, "fonts"),
    tone_of_voice: str(fd, "tone_of_voice"),
    dos: str(fd, "dos"),
    donts: str(fd, "donts"),
    hashtag_sets: (str(fd, "hashtag_sets") ?? "").split("\n").map((l) => l.trim()).filter(Boolean),
    sample_captions: str(fd, "sample_captions"),
  });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Brand Kit gespeichert." };
}

// --- Notes, onboarding, assignments ---------------------------------------------------

export async function addNote(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const body = str(fd, "body");
  if (!body) return { error: "Die Notiz ist leer." };
  const id = clientId(fd);
  const { error } = await s.supabase.from("notes").insert({ org_id: s.orgId, client_id: id, body, author_id: s.userId });
  if (error) return fail(error);
  await logActivity(s, { client_id: id, type: "note_added", summary: body.length > 80 ? `${body.slice(0, 80)}…` : body });
  refresh();
  return { ok: true };
}

export async function deleteNote(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("notes").delete().eq("id", String(fd.get("id")));
  refresh();
}

export async function toggleTask(fd: FormData) {
  const s = await requireSession();
  const done = fd.get("done") === "true";
  const { data } = await s.supabase.from("onboarding_tasks").update({ done }).eq("id", String(fd.get("id"))).select("title, client_id").single();
  if (data && done) await logActivity(s, { client_id: data.client_id, type: "task_done", summary: `Erledigt: ${data.title}` });
  refresh();
}

export async function addTask(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const title = str(fd, "title");
  if (!title) return { error: "Bitte einen Titel eingeben." };
  const id = clientId(fd);
  const { count } = await s.supabase.from("onboarding_tasks").select("id", { count: "exact", head: true }).eq("client_id", id);
  const { error } = await s.supabase.from("onboarding_tasks").insert({ org_id: s.orgId, client_id: id, title, position: count ?? 0, due_date: str(fd, "due_date") });
  if (error) return fail(error);
  refresh();
  return { ok: true };
}

export async function deleteTask(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("onboarding_tasks").delete().eq("id", String(fd.get("id")));
  refresh();
}

export async function setAssignment(fd: FormData) {
  const s = await requireAdmin();
  const id = clientId(fd);
  const userId = String(fd.get("user_id"));
  if (fd.get("assigned") === "true") {
    await s.supabase.from("client_assignments").upsert({ org_id: s.orgId, client_id: id, user_id: userId });
  } else {
    await s.supabase.from("client_assignments").delete().eq("client_id", id).eq("user_id", userId);
  }
  refresh();
}

// --- CSV import ---------------------------------------------------------------------

export type ImportResult = ActionResult & { imported?: number; skipped?: string[] };

export async function importClients(_p: ImportResult, fd: FormData): Promise<ImportResult> {
  const s = await requireStaff();
  const file = fd.get("file");
  const text = file instanceof File && file.size > 0 ? await file.text() : String(fd.get("csv") ?? "");
  const { parseClientCsv } = await import("@/lib/csv");
  const { rows, errors } = parseClientCsv(text);
  if (rows.length === 0) return { error: errors[0] ?? "Keine Zeilen gefunden." };

  const { data: existing } = await s.supabase.from("clients").select("name").eq("org_id", s.orgId);
  const known = new Set((existing ?? []).map((c) => c.name.toLowerCase()));
  const skipped = [...errors];
  let imported = 0;

  for (const r of rows) {
    if (known.has(r.name.toLowerCase())) {
      skipped.push(`${r.name}: existiert bereits`);
      continue;
    }
    const { data: c, error } = await s.supabase
      .from("clients")
      .insert({ org_id: s.orgId, name: r.name, status: r.status, website: r.website, industry: r.industry })
      .select("id")
      .single();
    if (error || !c) {
      skipped.push(`${r.name}: ${error?.message ?? "Fehler"}`);
      continue;
    }
    known.add(r.name.toLowerCase());
    imported++;
    await s.supabase.from("brand_kits").insert({ client_id: c.id, org_id: s.orgId });
    if (r.contact_name || r.contact_email) {
      await s.supabase.from("client_contacts").insert({
        org_id: s.orgId, client_id: c.id, name: r.contact_name ?? r.contact_email!, email: r.contact_email, phone: r.contact_phone, is_primary: true,
      });
    }
    if (r.retainer_cents != null) {
      await s.supabase.from("contracts").insert({
        org_id: s.orgId, client_id: c.id, monthly_retainer_cents: r.retainer_cents, start_date: r.contract_start ?? undefined,
        status: r.status === "churned" ? "ended" : "active",
      });
    }
    await logActivity(s, { client_id: c.id, type: "client_imported", summary: "Per CSV importiert" });
  }
  refresh();
  return { ok: true, imported, skipped };
}

import { parseEuroToCents } from "./format";
import type { ClientStatus } from "./types";

/** Minimal RFC 4180 parser; auto-detects ";" (German Excel) vs ",". */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const HEADER_ALIASES: Record<string, string> = {
  name: "name", kunde: "name", firma: "name", unternehmen: "name",
  status: "status",
  website: "website", webseite: "website",
  branche: "industry", industry: "industry",
  ansprechpartner: "contact_name", kontakt: "contact_name", contact_name: "contact_name",
  email: "contact_email", "e-mail": "contact_email", contact_email: "contact_email",
  telefon: "contact_phone", phone: "contact_phone", contact_phone: "contact_phone",
  retainer: "retainer", "retainer (€)": "retainer", "retainer_eur": "retainer", honorar: "retainer",
  vertragsbeginn: "contract_start", start: "contract_start", contract_start: "contract_start",
};

const STATUS_ALIASES: Record<string, ClientStatus> = {
  onboarding: "onboarding", aktiv: "active", active: "active",
  pausiert: "paused", paused: "paused", gekündigt: "churned", gekuendigt: "churned", churned: "churned",
};

export type ClientCsvRow = {
  name: string;
  status: ClientStatus;
  website: string | null;
  industry: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  retainer_cents: number | null;
  contract_start: string | null;
};

function toIsoDate(v: string | null) {
  if (!v) return null;
  const de = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (de) return `${de[3]}-${de[2].padStart(2, "0")}-${de[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

export function parseClientCsv(text: string): { rows: ClientCsvRow[]; errors: string[] } {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], errors: ["Die Datei braucht eine Kopfzeile und mindestens eine Datenzeile."] };
  const header = table[0].map((h) => HEADER_ALIASES[h.trim().toLowerCase()] ?? null);
  if (!header.includes("name")) return { rows: [], errors: ['Spalte "Name" fehlt in der Kopfzeile.'] };

  const rows: ClientCsvRow[] = [];
  const errors: string[] = [];
  table.slice(1).forEach((cells, i) => {
    const get = (key: string) => {
      const idx = header.indexOf(key);
      const v = idx >= 0 ? (cells[idx] ?? "").trim() : "";
      return v === "" ? null : v;
    };
    const name = get("name");
    if (!name) {
      errors.push(`Zeile ${i + 2}: kein Name`);
      return;
    }
    rows.push({
      name,
      status: STATUS_ALIASES[(get("status") ?? "").toLowerCase()] ?? "active",
      website: get("website"),
      industry: get("industry"),
      contact_name: get("contact_name"),
      contact_email: get("contact_email")?.toLowerCase() ?? null,
      contact_phone: get("contact_phone"),
      retainer_cents: parseEuroToCents(get("retainer")),
      contract_start: toIsoDate(get("contract_start")),
    });
  });
  return { rows, errors };
}

import { DELIVERABLE_LABELS } from "./labels";
import type { Deliverables } from "./types";

export const DELIVERABLE_KEYS = Object.keys(DELIVERABLE_LABELS) as (keyof Deliverables)[];

export function deliverablesText(d: Deliverables | null | undefined) {
  const parts = DELIVERABLE_KEYS.filter((k) => d?.[k]).map((k) => `${d![k]} ${DELIVERABLE_LABELS[k]}`);
  return parts.length ? parts.join(" · ") : "Kein Leistungsumfang hinterlegt";
}

export function deliverablesFromForm(fd: FormData) {
  const out: Deliverables = {};
  for (const k of DELIVERABLE_KEYS) {
    const n = Number.parseInt(String(fd.get(k) ?? ""), 10);
    if (Number.isFinite(n) && n > 0) out[k] = n;
  }
  return out;
}

import { Field, Input, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { LEAD_SOURCES } from "@/lib/labels";
import { centsToInput, formatCents } from "@/lib/format";
import type { Deal, Package } from "@/lib/types";
import { createDeal, updateDeal } from "./actions";

export function DealForm({ deal, packages, defaultNextStepAt }: { deal?: Deal; packages: Package[]; defaultNextStepAt?: string }) {
  return (
    <ActionForm action={deal ? updateDeal : createDeal} className="flex flex-col gap-3">
      {deal && <input type="hidden" name="id" value={deal.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Firma / Titel"><Input name="title" required defaultValue={deal?.title} placeholder="Autohaus Schmidt" /></Field>
        <Field label="Quelle">
          <Select name="source" defaultValue={deal?.source ?? "referral"}>
            {Object.entries(LEAD_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Ansprechpartner"><Input name="contact_name" defaultValue={deal?.contact_name ?? ""} /></Field>
        <Field label="E-Mail"><Input name="contact_email" type="email" defaultValue={deal?.contact_email ?? ""} /></Field>
        <Field label="Telefon"><Input name="contact_phone" defaultValue={deal?.contact_phone ?? ""} /></Field>
        <Field label="Paket">
          <Select name="package_id" defaultValue={deal?.package_id ?? ""}>
            <option value="">–</option>
            {packages.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatCents(p.monthly_price_cents)})</option>)}
          </Select>
        </Field>
        <Field label="Wert (€/Monat)" hint="Leer = Paketpreis"><Input name="value" inputMode="decimal" defaultValue={centsToInput(deal?.value_cents || null)} /></Field>
        {deal && <Field label="Wahrscheinlichkeit (%)"><Input name="probability" type="number" min={0} max={100} defaultValue={deal.probability} /></Field>}
        <Field label="Erwarteter Abschluss"><Input name="expected_close_date" type="date" defaultValue={deal?.expected_close_date ?? ""} /></Field>
      </div>
      <div className="grid gap-3 rounded-lg bg-amber-50 p-3 sm:grid-cols-[1fr_auto] dark:bg-amber-950/40">
        <Field label="Nächster Schritt"><Input name="next_step" defaultValue={deal?.next_step ?? ""} placeholder="Erstgespräch vereinbaren" /></Field>
        <Field label="Am"><Input name="next_step_at" type="date" required defaultValue={deal?.next_step_at ?? defaultNextStepAt ?? ""} /></Field>
      </div>
      <div><SubmitButton>{deal ? "Speichern" : "Lead anlegen"}</SubmitButton></div>
    </ActionForm>
  );
}

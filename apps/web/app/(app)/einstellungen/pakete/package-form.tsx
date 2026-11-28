import { Field, Input, Textarea } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { DELIVERABLE_LABELS } from "@/lib/labels";
import { centsToInput } from "@/lib/format";
import type { Package } from "@/lib/types";
import { savePackage } from "../actions";

export function PackageForm({ pkg }: { pkg?: Package }) {
  return (
    <ActionForm action={savePackage} resetOnSuccess={!pkg} className="flex flex-col gap-3">
      {pkg && <input type="hidden" name="id" value={pkg.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input name="name" required defaultValue={pkg?.name} placeholder="Growth" /></Field>
        <Field label="Preis pro Monat (€, netto)"><Input name="price" inputMode="decimal" defaultValue={centsToInput(pkg?.monthly_price_cents)} placeholder="2.500" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(Object.keys(DELIVERABLE_LABELS) as (keyof typeof DELIVERABLE_LABELS)[]).map((k) => (
          <Field key={k} label={DELIVERABLE_LABELS[k]}>
            <Input name={k} type="number" min={0} defaultValue={pkg?.deliverables?.[k] ?? ""} placeholder="0" />
          </Field>
        ))}
      </div>
      <Field label="Beschreibung"><Textarea name="description" defaultValue={pkg?.description ?? ""} /></Field>
      <div><SubmitButton>{pkg ? "Speichern" : "Paket anlegen"}</SubmitButton></div>
    </ActionForm>
  );
}

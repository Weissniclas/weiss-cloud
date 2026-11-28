import { Field, Input, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { CLIENT_STATUS } from "@/lib/labels";
import type { Client } from "@/lib/types";
import { createClientAction, updateClientAction } from "./actions";

export function ClientForm({ client }: { client?: Client }) {
  return (
    <ActionForm action={client ? updateClientAction : createClientAction} className="flex flex-col gap-3">
      {client && <input type="hidden" name="client_id" value={client.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input name="name" required defaultValue={client?.name} placeholder="Bäckerei Müller GmbH" /></Field>
        <Field label="Status">
          <Select name="status" defaultValue={client?.status ?? "onboarding"}>
            {Object.entries(CLIENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <Field label="Website"><Input name="website" type="url" defaultValue={client?.website ?? ""} placeholder="https://" /></Field>
        <Field label="Branche"><Input name="industry" defaultValue={client?.industry ?? ""} placeholder="Gastronomie" /></Field>
        <Field label="Adresse"><Input name="address" defaultValue={client?.address ?? ""} /></Field>
        <Field label="USt-IdNr."><Input name="vat_id" defaultValue={client?.vat_id ?? ""} /></Field>
      </div>
      <div><SubmitButton>{client ? "Speichern" : "Kunde anlegen"}</SubmitButton></div>
    </ActionForm>
  );
}

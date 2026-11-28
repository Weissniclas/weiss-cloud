"use client";

import { useActionState } from "react";
import { Field, Textarea } from "@/components/ui";
import { SubmitButton } from "@/components/ui/action-form";
import { importClients, type ImportResult } from "../actions";

export function ImportForm() {
  const [state, action] = useActionState<ImportResult, FormData>(importClients, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="CSV-Datei" hint="Export aus Excel, Numbers oder Google Sheets (Komma oder Semikolon getrennt).">
        <input name="file" type="file" accept=".csv,text/csv" className="text-sm" />
      </Field>
      <Field label="… oder Inhalt hier einfügen">
        <Textarea name="csv" rows={6} className="font-mono text-xs" placeholder={"Name;Status;Branche;Ansprechpartner;E-Mail;Telefon;Retainer;Vertragsbeginn\nBäckerei Müller;Aktiv;Gastronomie;Anna Müller;anna@mueller.de;0170 123;1500;01.03.2026"} />
      </Field>
      <div><SubmitButton>Importieren</SubmitButton></div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && (
        <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <p>{state.imported} Kunden importiert.</p>
          {state.skipped && state.skipped.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-amber-800 dark:text-amber-300">
              {state.skipped.map((s) => <li key={s}>{s}</li>)}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}

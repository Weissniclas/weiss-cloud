import { Card, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/session";
import { ImportForm } from "./import-form";

export const metadata = { title: "Kunden importieren" };

export default async function ImportPage() {
  await requireStaff();
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="Kunden importieren" description="Bestehende Kundenliste als CSV übernehmen. Kunden mit gleichem Namen werden übersprungen." />
      <Card>
        <p className="mb-4 text-sm text-neutral-500">
          Erkannte Spalten: <b>Name</b> (Pflicht), Status (Aktiv/Pausiert/Gekündigt/Onboarding), Website, Branche,
          Ansprechpartner, E-Mail, Telefon, Retainer (€/Monat), Vertragsbeginn (TT.MM.JJJJ).
        </p>
        <ImportForm />
      </Card>
    </div>
  );
}

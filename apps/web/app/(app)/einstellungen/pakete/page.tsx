import { Badge, Card, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/ui/action-form";
import { deliverablesText } from "@/lib/deliverables";
import { formatCents } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import type { Package } from "@/lib/types";
import { togglePackage } from "../actions";
import { PackageForm } from "./package-form";

export const metadata = { title: "Pakete" };

export default async function PackagesPage() {
  const s = await requireStaff();
  const { data } = await s.supabase.from("packages").select("*").eq("org_id", s.orgId).order("monthly_price_cents");
  const packages = (data ?? []) as Package[];

  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-500">Pakete sind die Vorlagen für Angebote, Deals und Verträge. Der Leistungsumfang gilt pro Monat.</p>
      {packages.length === 0 && <Empty>Noch keine Pakete angelegt.</Empty>}
      {packages.map((p) => (
        <Card
          key={p.id}
          title={<span className="flex items-center gap-2">{p.name} {!p.active && <Badge>archiviert</Badge>}</span>}
          actions={<span className="text-sm font-semibold tabular-nums">{formatCents(p.monthly_price_cents)} / Monat</span>}
        >
          <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-400">{deliverablesText(p.deliverables)}</p>
          {s.isAdmin && (
            <details>
              <summary className="cursor-pointer text-sm text-neutral-500">Bearbeiten</summary>
              <div className="mt-3 space-y-3">
                <PackageForm pkg={p} />
                <form action={togglePackage}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="active" value={String(!p.active)} />
                  <SubmitButton variant="ghost">{p.active ? "Archivieren" : "Wieder aktivieren"}</SubmitButton>
                </form>
              </div>
            </details>
          )}
        </Card>
      ))}
      {s.isAdmin && (
        <Card title="Neues Paket">
          <PackageForm />
        </Card>
      )}
    </div>
  );
}

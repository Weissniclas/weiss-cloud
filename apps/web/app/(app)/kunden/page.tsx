import Link from "next/link";
import { Badge, ButtonLink, Empty, Input, PageHeader, Select } from "@/components/ui";
import { CLIENT_STATUS } from "@/lib/labels";
import { formatCents } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { Client, ClientStatus } from "@/lib/types";

export const metadata = { title: "Kunden" };

export default async function ClientsPage({ searchParams }: PageProps<"/kunden">) {
  const s = await requireSession();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && sp.status in CLIENT_STATUS ? (sp.status as ClientStatus) : null;

  let query = s.supabase.from("clients").select("*").eq("org_id", s.orgId).order("name");
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await query;
  const clients = (data ?? []) as Client[];
  const ids = clients.map((c) => c.id);

  const [{ data: contracts }, { data: tasks }] = await Promise.all([
    s.isStaff && ids.length
      ? s.supabase.from("contracts").select("client_id, monthly_retainer_cents").eq("status", "active").in("client_id", ids)
      : Promise.resolve({ data: [] as { client_id: string; monthly_retainer_cents: number }[] }),
    ids.length
      ? s.supabase.from("onboarding_tasks").select("client_id, done").in("client_id", ids)
      : Promise.resolve({ data: [] as { client_id: string; done: boolean }[] }),
  ]);
  const retainer = new Map<string, number>();
  for (const c of contracts ?? []) retainer.set(c.client_id, (retainer.get(c.client_id) ?? 0) + c.monthly_retainer_cents);
  const progress = new Map<string, { done: number; total: number }>();
  for (const t of tasks ?? []) {
    const p = progress.get(t.client_id) ?? { done: 0, total: 0 };
    p.total++;
    if (t.done) p.done++;
    progress.set(t.client_id, p);
  }
  const mrr = [...retainer.values()].reduce((a, b) => a + b, 0);

  return (
    <div>
      <PageHeader
        title="Kunden"
        description={`${clients.length} Kunden${s.isStaff ? ` · ${formatCents(mrr)} MRR` : ""}`}
        actions={s.isStaff && (
          <>
            <ButtonLink href="/kunden/import" variant="secondary">CSV-Import</ButtonLink>
            <ButtonLink href="/kunden/neu">Neuer Kunde</ButtonLink>
          </>
        )}
      />
      <form className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input name="q" defaultValue={q} placeholder="Suchen …" className="sm:max-w-xs" />
        <Select name="status" defaultValue={status ?? ""} className="sm:max-w-48">
          <option value="">Alle Status</option>
          {Object.entries(CLIENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <button className="rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700">Filtern</button>
      </form>

      {clients.length === 0 ? (
        <Empty>{q || status ? "Keine Kunden gefunden." : "Noch keine Kunden. Leg den ersten an oder importiere eine CSV."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-500 dark:border-neutral-800">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Branche</th>
                <th className="px-4 py-3 font-medium">Onboarding</th>
                {s.isStaff && <th className="px-4 py-3 text-right font-medium">Retainer</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {clients.map((c) => {
                const p = progress.get(c.id);
                return (
                  <tr key={c.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900">
                    <td className="px-4 py-3 font-medium"><Link href={`/kunden/${c.id}`} className="hover:underline">{c.name}</Link></td>
                    <td className="px-4 py-3"><Badge tone={CLIENT_STATUS[c.status].tone}>{CLIENT_STATUS[c.status].label}</Badge></td>
                    <td className="px-4 py-3 text-neutral-500">{c.industry ?? "–"}</td>
                    <td className="px-4 py-3 text-neutral-500">{p ? `${p.done}/${p.total}` : "–"}</td>
                    {s.isStaff && <td className="px-4 py-3 text-right tabular-nums">{retainer.has(c.id) ? formatCents(retainer.get(c.id)) : "–"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

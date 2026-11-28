import Link from "next/link";
import { Users } from "lucide-react";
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
        <button className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium shadow-xs hover:bg-zinc-50">Filtern</button>
      </form>

      {clients.length === 0 ? (
        <Empty icon={Users}>{q || status ? "Keine Kunden gefunden." : "Noch keine Kunden. Leg den ersten an oder importiere eine CSV."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-zinc-100 bg-zinc-50/60 text-left text-xs font-medium text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Branche</th>
                <th className="px-4 py-3 font-medium">Onboarding</th>
                {s.isStaff && <th className="px-4 py-3 text-right font-medium">Retainer</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {clients.map((c) => {
                const p = progress.get(c.id);
                return (
                  <tr key={c.id} className="transition hover:bg-brand-50/40">
                    <td className="px-4 py-3.5 font-medium"><Link href={`/kunden/${c.id}`} className="flex items-center gap-3 hover:text-brand-700"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-xs font-semibold text-pop-cyan">{c.name.slice(0, 2).toUpperCase()}</span>{c.name}</Link></td>
                    <td className="px-4 py-3"><Badge tone={CLIENT_STATUS[c.status].tone}>{CLIENT_STATUS[c.status].label}</Badge></td>
                    <td className="px-4 py-3 text-zinc-500">{c.industry ?? "–"}</td>
                    <td className="px-4 py-3 text-zinc-500">{p ? `${p.done}/${p.total}` : "–"}</td>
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

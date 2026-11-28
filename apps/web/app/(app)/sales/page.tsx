import Link from "next/link";
import { CalendarClock, Handshake, Target, TrendingUp, UserPlus } from "lucide-react";
import { ButtonLink, Card, PageHeader, Stat } from "@/components/ui";
import { daysAgoIso, formatCents, formatDate, todayBerlin } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import type { Deal } from "@/lib/types";
import { Board } from "./board";

export const metadata = { title: "Sales" };

export default async function SalesPage() {
  const s = await requireStaff();
  const today = todayBerlin();
  const since90 = daysAgoIso(90);
  const since7 = daysAgoIso(7);

  const [{ data: open }, { data: closed }] = await Promise.all([
    s.supabase
      .from("deals")
      .select("id, title, contact_name, stage, value_cents, probability, next_step, next_step_at, created_at")
      .eq("org_id", s.orgId)
      .not("stage", "in", "(won,lost)")
      .order("next_step_at", { ascending: true, nullsFirst: true }),
    s.supabase.from("deals").select("id, title, stage, value_cents, lost_reason, closed_at").eq("org_id", s.orgId).in("stage", ["won", "lost"]).gte("closed_at", since90).order("closed_at", { ascending: false }),
  ]);
  const deals = (open ?? []) as (Deal & { created_at: string })[];
  const closedDeals = (closed ?? []) as Deal[];

  const weighted = deals.reduce((a, d) => a + Math.round((d.value_cents * d.probability) / 100), 0);
  const total = deals.reduce((a, d) => a + d.value_cents, 0);
  const newThisWeek = deals.filter((d) => d.created_at >= since7).length + closedDeals.filter((d) => (d.closed_at ?? "") >= since7).length;
  const won = closedDeals.filter((d) => d.stage === "won");
  const winRate = closedDeals.length ? Math.round((won.length / closedDeals.length) * 100) : null;
  const due = deals.filter((d) => !d.next_step_at || d.next_step_at <= today);

  return (
    <div>
      <PageHeader title="Sales" description="Ziehe Deals zwischen den Spalten. Jeder offene Deal braucht einen nächsten Schritt." actions={<ButtonLink href="/sales/neu">Neuer Lead</ButtonLink>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Target} accent="pink" label="Pipeline (gewichtet)" value={formatCents(weighted)} hint={`${formatCents(total)} ungewichtet, pro Monat`} />
        <Stat icon={Handshake} accent="brand" label="Offene Deals" value={deals.length} />
        <Stat icon={UserPlus} accent="cyan" label="Neue Leads (7 Tage)" value={newThisWeek} />
        <Stat icon={TrendingUp} accent="lime" label="Abschlussquote (90 Tage)" value={winRate == null ? "–" : `${winRate} %`} hint={`${won.length} gewonnen / ${closedDeals.length} entschieden`} />
      </div>

      {due.length > 0 && (
        <Card icon={CalendarClock} accent="orange" title={`Fällige Follow-ups (${due.length})`} className="mb-6">
          <ul className="divide-y divide-zinc-200 text-sm">
            {due.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/sales/${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                <span className={d.next_step_at && d.next_step_at < today ? "text-red-600" : "text-amber-700"}>
                  {d.next_step ?? "Kein nächster Schritt"} · {d.next_step_at ? formatDate(d.next_step_at) : "ohne Datum"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Board deals={deals} today={today} />

      {closedDeals.length > 0 && (
        <Card title="Entschieden (letzte 90 Tage)" className="mt-6">
          <ul className="divide-y divide-zinc-200 text-sm">
            {closedDeals.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/sales/${d.id}`} className="hover:underline">{d.stage === "won" ? "✅" : "❌"} {d.title}</Link>
                <span className="text-zinc-500">{d.stage === "lost" ? d.lost_reason : formatCents(d.value_cents)} · {formatDate(d.closed_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

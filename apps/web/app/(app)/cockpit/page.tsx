import Link from "next/link";
import { CalendarClock, Euro, FileSignature, Handshake, ListChecks, ShieldCheck, Target, Users } from "lucide-react";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { CLIENT_STATUS } from "@/lib/labels";
import { formatCents, formatDate, todayBerlin } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { ClientStatus } from "@/lib/types";

export const metadata = { title: "Cockpit" };

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", hour12: false, timeZone: "Europe/Berlin" }).format(new Date()));
  return h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend";
}

export default async function CockpitPage() {
  const s = await requireSession();
  const today = todayBerlin();
  const in60 = addDays(today, 60);

  const [clients, contracts, deals, tasks, factors] = await Promise.all([
    s.supabase.from("clients").select("id, name, status").eq("org_id", s.orgId),
    s.isStaff ? s.supabase.from("contracts").select("client_id, monthly_retainer_cents, end_date, notice_period_days").eq("org_id", s.orgId).eq("status", "active") : null,
    s.isStaff ? s.supabase.from("deals").select("id, title, value_cents, probability, next_step, next_step_at").eq("org_id", s.orgId).not("stage", "in", "(won,lost)") : null,
    s.supabase.from("onboarding_tasks").select("client_id, done").eq("org_id", s.orgId).eq("done", false),
    s.supabase.auth.mfa.listFactors(),
  ]);

  const clientList = (clients.data ?? []) as { id: string; name: string; status: ClientStatus }[];
  const nameOf = new Map(clientList.map((c) => [c.id, c.name]));
  const byStatus = (st: ClientStatus) => clientList.filter((c) => c.status === st).length;
  const activeContracts = contracts?.data ?? [];
  const mrr = activeContracts.reduce((a, c) => a + c.monthly_retainer_cents, 0);
  const ending = activeContracts
    .filter((c) => c.end_date && c.end_date <= in60)
    .sort((a, b) => (a.end_date ?? "").localeCompare(b.end_date ?? ""));
  const openDeals = deals?.data ?? [];
  const weighted = openDeals.reduce((a, d) => a + Math.round((d.value_cents * d.probability) / 100), 0);
  const dueDeals = openDeals.filter((d) => !d.next_step_at || d.next_step_at <= today);
  const openTasks = new Map<string, number>();
  for (const t of tasks.data ?? []) openTasks.set(t.client_id, (openTasks.get(t.client_id) ?? 0) + 1);
  const hasMfa = (factors.data?.totp ?? []).some((f) => f.status === "verified");

  return (
    <div className="max-w-6xl">
      <PageHeader eyebrow={formatDate(today)} title={greeting()} description="So steht die Agentur heute." />

      {!hasMfa && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3 text-sm text-brand-900">
          <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-brand-600" /> Schütze deinen Zugang mit Zwei-Faktor-Anmeldung.</span>
          <Link href="/einstellungen/sicherheit" className="font-semibold text-brand-700 hover:text-brand-800">Jetzt einrichten →</Link>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {s.isStaff && <Stat icon={Euro} accent="brand" label="MRR" value={formatCents(mrr)} hint={`${formatCents(mrr * 12)} ARR · ${activeContracts.length} aktive Verträge`} />}
        <Stat icon={Users} accent="cyan" label="Aktive Kunden" value={byStatus("active")} hint={`${byStatus("onboarding")} im Onboarding · ${byStatus("paused")} pausiert`} />
        {s.isStaff && <Stat icon={Target} accent="pink" label="Pipeline (gewichtet)" value={formatCents(weighted)} hint={`${openDeals.length} offene Deals`} />}
        {s.isStaff && <Stat icon={CalendarClock} accent="orange" label="Follow-ups fällig" value={dueDeals.length} hint={dueDeals.length ? "heute oder überfällig" : "alles erledigt"} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {s.isStaff && (
          <Card icon={Handshake} accent="pink" title="Heute im Sales" actions={<Link href="/sales" className="text-xs font-medium text-brand-600 hover:text-brand-700">Pipeline →</Link>}>
            {dueDeals.length === 0 ? (
              <p className="text-sm text-zinc-500">Keine fälligen Follow-ups.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {dueDeals.slice(0, 8).map((d) => (
                  <li key={d.id} className="flex justify-between gap-2">
                    <Link href={`/sales/${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                    <span className={d.next_step_at && d.next_step_at < today ? "text-red-600" : "text-amber-700"}>{d.next_step ?? "nächster Schritt fehlt"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card icon={ListChecks} accent="yellow" title="Onboarding offen" actions={<Link href="/kunden?status=onboarding" className="text-xs font-medium text-brand-600 hover:text-brand-700">Kunden →</Link>}>
          {openTasks.size === 0 ? (
            <p className="text-sm text-zinc-500">Keine offenen Onboarding-Aufgaben.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {[...openTasks.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => (
                <li key={id} className="flex justify-between">
                  <Link href={`/kunden/${id}`} className="hover:underline">{nameOf.get(id) ?? "Kunde"}</Link>
                  <span className="text-zinc-500">{n} offen</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {s.isStaff && (
          <Card icon={FileSignature} accent="cyan" title="Verträge enden bald (60 Tage)">
            {ending.length === 0 ? (
              <p className="text-sm text-zinc-500">Kein Vertrag endet in den nächsten 60 Tagen.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {ending.map((c) => (
                  <li key={c.client_id} className="flex justify-between">
                    <Link href={`/kunden/${c.client_id}`} className="hover:underline">{nameOf.get(c.client_id)}</Link>
                    <span className={c.end_date! < today ? "text-red-600" : "text-zinc-500"}>{formatDate(c.end_date)} · {formatCents(c.monthly_retainer_cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card icon={Users} accent="lime" title="Kunden nach Status">
          <ul className="flex flex-wrap gap-2">
            {(Object.keys(CLIENT_STATUS) as ClientStatus[]).map((st) => (
              <li key={st}>
                <Link href={`/kunden?status=${st}`}><Badge tone={CLIENT_STATUS[st].tone}>{CLIENT_STATUS[st].label}: {byStatus(st)}</Badge></Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-3 text-sm text-zinc-500 sm:grid-cols-3">
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white p-4">Content & Posting-Status: ab Phase 2</p>
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white p-4">Offene Rechnungen: ab Phase 3</p>
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white p-4">Ad-Spend & ROAS: ab Phase 5</p>
      </div>
    </div>
  );
}

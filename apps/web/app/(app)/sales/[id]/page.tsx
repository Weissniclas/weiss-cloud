import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, Card, Field, Input, PageHeader, Textarea } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { LEAD_SOURCES, OPEN_STAGES, stageLabel } from "@/lib/labels";
import { formatCents, formatDateTime, todayBerlin } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import type { Activity, Deal, Package } from "@/lib/types";
import { completeFollowUp, deleteDeal, markLost, moveDealForm, reopenDeal, winDeal } from "../actions";
import { DealForm } from "../deal-form";

export default async function DealPage({ params }: PageProps<"/sales/[id]">) {
  const { id } = await params;
  const s = await requireStaff();
  const { data: deal } = await s.supabase.from("deals").select("*").eq("id", id).maybeSingle<Deal>();
  if (!deal) notFound();
  const [{ data: packages }, { data: activities }] = await Promise.all([
    s.supabase.from("packages").select("*").eq("org_id", s.orgId).eq("active", true),
    s.supabase.from("activities").select("*").eq("deal_id", id).order("created_at", { ascending: false }),
  ]);
  const isOpen = deal.stage !== "won" && deal.stage !== "lost";

  return (
    <div className="max-w-5xl">
      <p className="mb-2 text-sm"><Link href="/sales" className="text-neutral-500 hover:underline">← Sales</Link></p>
      <PageHeader
        title={deal.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={deal.stage === "won" ? "green" : deal.stage === "lost" ? "red" : "blue"}>{stageLabel(deal.stage)}</Badge>
            <span>{formatCents(deal.value_cents)} / Monat · {deal.probability} % · {LEAD_SOURCES[deal.source]}</span>
          </span>
        }
        actions={deal.client_id && <ButtonLink href={`/kunden/${deal.client_id}`} variant="secondary">Zum Kunden</ButtonLink>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {isOpen && (
            <Card title="Follow-up erledigt?">
              <ActionForm action={completeFollowUp} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <input type="hidden" name="id" value={deal.id} />
                <Field label="Neuer nächster Schritt" className="flex-1"><Input name="next_step" placeholder="Angebot nachfassen" /></Field>
                <Field label="Am"><Input name="next_step_at" type="date" required defaultValue={todayBerlin()} /></Field>
                <SubmitButton variant="secondary">Speichern</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card title="Details"><DealForm deal={deal} packages={(packages ?? []) as Package[]} /></Card>
        </div>
        <div className="space-y-6">
          {isOpen ? (
            <Card title="Abschluss">
              <form action={moveDealForm} className="mb-4 flex gap-2">
                <input type="hidden" name="id" value={deal.id} />
                <select name="stage" defaultValue={deal.stage} className="flex-1 rounded-md border border-neutral-300 bg-transparent px-2 py-2 text-sm dark:border-neutral-700">
                  {OPEN_STAGES.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
                </select>
                <SubmitButton variant="secondary">Phase setzen</SubmitButton>
              </form>
              <form action={winDeal} className="mb-4">
                <input type="hidden" name="id" value={deal.id} />
                <ConfirmSubmit variant="secondary" message="Deal als gewonnen markieren? Kunde, Vertrag und Onboarding-Checkliste werden automatisch angelegt.">✅ Gewonnen → Kunde anlegen</ConfirmSubmit>
              </form>
              <ActionForm action={markLost} className="flex flex-col gap-2 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <input type="hidden" name="id" value={deal.id} />
                <Textarea name="lost_reason" rows={2} placeholder="Grund (zu teuer, Timing, Konkurrenz …)" />
                <div><SubmitButton variant="danger">Als verloren markieren</SubmitButton></div>
              </ActionForm>
            </Card>
          ) : (
            <Card title="Abschluss">
              {deal.stage === "lost" && <p className="mb-3 text-sm">Grund: {deal.lost_reason}</p>}
              {deal.stage === "lost" && (
                <form action={reopenDeal}><input type="hidden" name="id" value={deal.id} /><SubmitButton variant="secondary">Wieder öffnen</SubmitButton></form>
              )}
              {deal.stage === "won" && <p className="text-sm text-neutral-500">Gewonnen am {formatDateTime(deal.closed_at)}.</p>}
            </Card>
          )}
          <Card title="Verlauf">
            <ol className="space-y-2 text-sm">
              {((activities ?? []) as Activity[]).map((a) => (
                <li key={a.id}><p>{a.summary}</p><p className="text-xs text-neutral-500">{formatDateTime(a.created_at)}</p></li>
              ))}
            </ol>
          </Card>
          <form action={deleteDeal}>
            <input type="hidden" name="id" value={deal.id} />
            <ConfirmSubmit message="Deal endgültig löschen?">Deal löschen</ConfirmSubmit>
          </form>
        </div>
      </div>
    </div>
  );
}

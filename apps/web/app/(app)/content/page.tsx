import Link from "next/link";
import { CalendarDays, CircleX, Inbox, Send, Sparkles } from "lucide-react";
import { Card, Empty, PageHeader, Select } from "@/components/ui";
import { SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { DueCard, PlannedRow, ReviewCard, type PostView } from "@/components/content/post-card";
import { captionsEnabled } from "@/lib/ai/caption";
import { berlinDateInfo } from "@/lib/berlin-time";
import { daysAgoIso, formatDate } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { deleteAsset, retryAsset } from "./actions";

export const metadata = { title: "Content" };

export default async function ContentPage({ searchParams }: PageProps<"/content">) {
  const s = await requireSession();
  const sp = await searchParams;
  const clientFilter = typeof sp.kunde === "string" ? sp.kunde : "";

  const { data: clients } = await s.supabase.from("clients").select("id, name").eq("org_id", s.orgId).order("name");
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.name]));

  let postsQuery = s.supabase
    .from("posts")
    .select("id, client_id, title, caption, first_comment, status, platforms, scheduled_at, published_at")
    .eq("org_id", s.orgId)
    .or(`status.in.(internal_review,client_review,approved,scheduled),published_at.gte.${daysAgoIso(14)}`)
    .order("scheduled_at", { ascending: true, nullsFirst: false });
  if (clientFilter) postsQuery = postsQuery.eq("client_id", clientFilter);
  let assetsQuery = s.supabase.from("media_assets").select("id, client_id, post_id, storage_path, file_name, status, error").eq("org_id", s.orgId);
  if (clientFilter) assetsQuery = assetsQuery.eq("client_id", clientFilter);
  const [{ data: posts }, { data: assets }] = await Promise.all([postsQuery, assetsQuery]);

  const assetByPost = new Map((assets ?? []).filter((a) => a.post_id).map((a) => [a.post_id!, a]));
  const paths = [...assetByPost.values()].map((a) => a.storage_path);
  const { data: signed } = paths.length ? await s.supabase.storage.from("media").createSignedUrls(paths, 60 * 60 * 6) : { data: [] };
  const urlByPath = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));

  const views: PostView[] = (posts ?? []).map((p) => {
    const a = assetByPost.get(p.id);
    return {
      ...p,
      clientName: clientName.get(p.client_id) ?? "Kunde",
      videoUrl: a ? urlByPath.get(a.storage_path) ?? null : null,
      fileName: a?.file_name ?? null,
      aiNote: a?.error ?? null,
    };
  });
  const now = new Date().toISOString();
  const review = views.filter((p) => p.status === "internal_review" || p.status === "client_review");
  const due = views.filter((p) => p.status === "scheduled" && p.scheduled_at && p.scheduled_at <= now);
  const planned = views.filter((p) => (p.status === "scheduled" || p.status === "approved") && !(p.scheduled_at && p.scheduled_at <= now));
  const published = views.filter((p) => p.status === "published");
  const stuck = (assets ?? []).filter((a) => a.status === "failed" || (a.status !== "planned" && !a.post_id));

  const byDay = new Map<string, PostView[]>();
  for (const p of planned) {
    const key = p.scheduled_at ? berlinDateInfo(new Date(p.scheduled_at)).date : "ohne Termin";
    byDay.set(key, [...(byDay.get(key) ?? []), p]);
  }

  return (
    <div>
      <PageHeader
        title="Content"
        description="Videos kommen über den Video-Eingang in der Kundenakte rein, werden mit KI-Caption eingeplant und hier freigegeben."
        actions={
          <form className="flex gap-2">
            <Select name="kunde" defaultValue={clientFilter} className="w-56">
              <option value="">Alle Kunden</option>
              {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <button className="rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium shadow-xs hover:bg-zinc-50">Filtern</button>
          </form>
        }
      />

      {!captionsEnabled() && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3 text-sm text-brand-900">
          <Sparkles size={16} className="text-brand-600" /> KI-Captions sind noch nicht aktiviert: Es fehlt der Anthropic-API-Key. Videos werden trotzdem eingeplant, die Caption schreibst du dann selbst.
        </div>
      )}

      {due.length > 0 && (
        <section className="mb-8 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Send size={16} className="text-pop-orange" /> Jetzt posten ({due.length})</h2>
          <p className="text-xs text-zinc-500">Bis Meta/TikTok die App freigeben, postest du diese Videos per Hand: Video laden, Caption kopieren, posten, abhaken.</p>
          {due.map((p) => <DueCard key={p.id} post={p} />)}
        </section>
      )}

      <section className="mb-8 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Inbox size={16} className="text-brand-600" /> Zur Freigabe ({review.length})</h2>
        {review.length === 0 ? (
          <Empty icon={Inbox}>Nichts zu prüfen. Lade fertige Videos im <b>Video-Eingang</b> eines Kunden hoch: <Link href="/kunden" className="font-medium text-brand-600">Kunden öffnen</Link></Empty>
        ) : (
          review.map((p) => <ReviewCard key={p.id} post={p} />)
        )}
      </section>

      {stuck.length > 0 && (
        <Card icon={CircleX} accent="pink" title={`Probleme (${stuck.length})`} className="mb-8">
          <ul className="divide-y divide-zinc-100 text-sm">
            {stuck.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1"><b>{a.file_name}</b> · {clientName.get(a.client_id)}<br /><span className="text-xs text-pop-pink">{a.error ?? `Status: ${a.status}`}</span></span>
                <form action={retryAsset}><input type="hidden" name="id" value={a.id} /><SubmitButton variant="secondary">Nochmal versuchen</SubmitButton></form>
                <form action={deleteAsset}><input type="hidden" name="id" value={a.id} /><ConfirmSubmit message="Video löschen?" variant="ghost">Löschen</ConfirmSubmit></form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card icon={CalendarDays} accent="orange" title={`Geplant (${planned.length})`} className="mb-8">
        {planned.length === 0 ? (
          <p className="text-sm text-zinc-500">Noch nichts freigegeben.</p>
        ) : (
          <div className="space-y-4">
            {[...byDay.entries()].map(([day, list]) => (
              <div key={day}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {day === "ohne Termin" ? day : new Date(`${day}T12:00:00Z`).toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "long" })}
                </p>
                <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-100">{list.map((p) => <PlannedRow key={p.id} post={p} />)}</ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      {published.length > 0 && (
        <Card title={`Veröffentlicht (14 Tage)`}>
          <ul className="space-y-1 text-sm">
            {published.map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">✅ {p.title || p.fileName} · {p.clientName}</span><span className="text-zinc-500">{formatDate(p.scheduled_at)}</span></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}

import Link from "next/link";
import { CalendarDays, List, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ListView } from "@/components/content/list-view";
import { Planner } from "@/components/planner/planner";
import type { PlannerPost } from "@/components/planner/types";
import { captionsEnabled } from "@/lib/ai/caption";
import { addDaysToDate, berlinDateInfo, berlinToUtcIso } from "@/lib/berlin-time";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Planer" };

const OPEN_STATUSES = ["idea", "in_progress", "internal_review", "client_review", "approved"] as const;

function mondayOf(date: string) {
  const weekday = ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
  return addDaysToDate(date, 1 - weekday);
}

export default async function ContentPage({ searchParams }: PageProps<"/content">) {
  const s = await requireSession();
  const sp = await searchParams;
  const clientFilter = typeof sp.kunde === "string" ? sp.kunde : "";
  const asList = sp.ansicht === "liste";
  const now = new Date();
  const today = berlinDateInfo(now).date;
  const weekParam = typeof sp.woche === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.woche) ? sp.woche : today;
  const weekStart = mondayOf(weekParam);

  const tabs = (
    <div className="inline-flex gap-1 rounded-xl bg-zinc-100/80 p-1">
      {[
        { href: `/content${clientFilter ? `?kunde=${clientFilter}` : ""}`, label: "Planer", icon: CalendarDays, active: !asList },
        { href: `/content?ansicht=liste${clientFilter ? `&kunde=${clientFilter}` : ""}`, label: "Freigabe-Liste", icon: List, active: asList },
      ].map(({ href, label, icon: Icon, active }) => (
        <Link key={label} href={href} className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${active ? "bg-white text-brand-700 shadow-xs" : "text-zinc-500 hover:text-zinc-900"}`}>
          <Icon size={15} /> {label}
        </Link>
      ))}
    </div>
  );

  if (asList) {
    return (
      <div>
        <PageHeader title="Content" description="Alle Videos, die auf Freigabe warten oder geplant sind." actions={tabs} />
        <ListView clientFilter={clientFilter} />
      </div>
    );
  }

  const from = berlinToUtcIso(weekStart, "00:00");
  const to = berlinToUtcIso(addDaysToDate(weekStart, 7), "00:00");
  let weekQ = s.supabase.from("posts").select("*").eq("org_id", s.orgId).gte("scheduled_at", from).lt("scheduled_at", to).neq("status", "failed");
  let backlogQ = s.supabase.from("posts").select("*").eq("org_id", s.orgId).is("scheduled_at", null).in("status", [...OPEN_STATUSES]).order("created_at");
  if (clientFilter) {
    weekQ = weekQ.eq("client_id", clientFilter);
    backlogQ = backlogQ.eq("client_id", clientFilter);
  }
  const [{ data: clients }, { data: weekPosts }, { data: backlog }, { data: slots }] = await Promise.all([
    s.supabase.from("clients").select("id, name").eq("org_id", s.orgId).neq("status", "churned").order("name"),
    weekQ,
    backlogQ,
    s.supabase.from("posting_slots").select("client_id, weekday, time_of_day, platforms").eq("org_id", s.orgId).eq("active", true),
  ]);

  const rows = [...(weekPosts ?? []), ...(backlog ?? [])];
  const ids = rows.map((p) => p.id);
  const { data: assets } = ids.length
    ? await s.supabase.from("media_assets").select("post_id, storage_path, frame_paths, file_name, error").in("post_id", ids)
    : { data: [] };
  const assetByPost = new Map((assets ?? []).map((a) => [a.post_id!, a]));
  const paths = (assets ?? []).flatMap((a) => [a.storage_path, ...(a.frame_paths[0] ? [a.frame_paths[0]] : [])]);
  const { data: signed } = paths.length ? await s.supabase.storage.from("media").createSignedUrls(paths, 60 * 60 * 6) : { data: [] };
  const url = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));
  const nameOf = new Map((clients ?? []).map((c) => [c.id, c.name]));

  const toView = (p: (typeof rows)[number]): PlannerPost => {
    const a = assetByPost.get(p.id);
    return {
      id: p.id,
      clientId: p.client_id,
      clientName: nameOf.get(p.client_id) ?? "Kunde",
      title: p.title,
      caption: p.caption,
      firstComment: p.first_comment,
      status: p.status,
      platforms: p.platforms,
      scheduledAt: p.scheduled_at,
      thumbUrl: a?.frame_paths[0] ? url.get(a.frame_paths[0]) ?? null : null,
      videoUrl: a ? url.get(a.storage_path) ?? null : null,
      fileName: a?.file_name ?? null,
      aiNote: a?.error ?? null,
    };
  };

  return (
    <div>
      <PageHeader title="Planer" description="Alle Kundenvideos einer Woche. Ziehen zum Planen, klicken zum Bearbeiten." actions={tabs} />
      {!captionsEnabled() && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-2.5 text-sm text-brand-900">
          <Sparkles size={16} className="text-brand-600" /> KI-Captions sind noch nicht aktiviert (Anthropic-API-Key fehlt).
        </div>
      )}
      <Planner
        orgId={s.orgId}
        weekStart={weekStart}
        today={today}
        nowIso={now.toISOString()}
        posts={(weekPosts ?? []).map(toView)}
        backlog={(backlog ?? []).map(toView)}
        clients={clients ?? []}
        slots={(slots ?? []).map((x) => ({ clientId: x.client_id, weekday: x.weekday, time: x.time_of_day, platforms: x.platforms }))}
        clientFilter={clientFilter}
      />
    </div>
  );
}

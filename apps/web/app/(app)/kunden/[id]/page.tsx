import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { CLIENT_STATUS } from "@/lib/labels";
import { startOfMonthBerlinIso } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { Activity, BrandKit, Client, ClientContact, Contract, Deliverables, Note, OnboardingTask, Package, Profile } from "@/lib/types";
import { deleteClientAction } from "../actions";
import { SlotsCard } from "@/components/content/slots-card";
import { VideoInboxCard } from "@/components/content/video-inbox-card";
import { ClientForm } from "../client-form";
import { AssignmentsCard, BrandKitCard, ContactsCard, ContractCard, DeliveryCard, NotesCard, OnboardingCard, TimelineCard } from "./sections";

export default async function ClientPage({ params }: PageProps<"/kunden/[id]">) {
  const { id } = await params;
  const s = await requireSession();
  const { data: client } = await s.supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>();
  if (!client) notFound();

  const monthStart = startOfMonthBerlinIso();
  const [contacts, contracts, packages, kit, notes, tasks, activities, published, members, assignments] = await Promise.all([
    s.supabase.from("client_contacts").select("*").eq("client_id", id).order("is_primary", { ascending: false }).order("name"),
    s.isStaff ? s.supabase.from("contracts").select("*").eq("client_id", id).order("start_date", { ascending: false }) : null,
    s.isStaff ? s.supabase.from("packages").select("*").eq("org_id", s.orgId).eq("active", true).order("monthly_price_cents") : null,
    s.supabase.from("brand_kits").select("*").eq("client_id", id).maybeSingle(),
    s.supabase.from("notes").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(50),
    s.supabase.from("onboarding_tasks").select("*").eq("client_id", id).order("position"),
    s.supabase.from("activities").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(30),
    s.supabase.from("post_targets").select("format, posts!inner(client_id)").eq("posts.client_id", id).eq("status", "published").gte("published_at", monthStart),
    s.supabase.from("memberships").select("user_id, role").eq("org_id", s.orgId),
    s.isAdmin ? s.supabase.from("client_assignments").select("user_id").eq("client_id", id) : null,
  ]);
  const [slots, openPosts] = await Promise.all([
    s.supabase.from("posting_slots").select("id, weekday, time_of_day, platforms").eq("client_id", id),
    s.supabase.from("posts").select("status").eq("client_id", id).in("status", ["internal_review", "client_review", "approved", "scheduled"]),
  ]);
  const postStats = {
    review: (openPosts.data ?? []).filter((p) => p.status === "internal_review" || p.status === "client_review").length,
    planned: (openPosts.data ?? []).filter((p) => p.status === "approved" || p.status === "scheduled").length,
  };

  const memberIds = (members.data ?? []).map((m) => m.user_id);
  const { data: profiles } = memberIds.length ? await s.supabase.from("profiles").select("id, email, full_name").in("id", memberIds) : { data: [] };
  const names = new Map((profiles as Profile[] ?? []).map((p) => [p.id, p.full_name ?? p.email]));

  const contractList = (contracts?.data ?? []) as Contract[];
  const activeContract = contractList.find((c) => c.status === "active") ?? contractList[0] ?? null;
  const delivered: Deliverables = {};
  for (const t of (published.data ?? []) as { format: string }[]) {
    const key = t.format === "reel" ? "reels" : t.format === "story" ? "stories" : t.format === "video" || t.format === "short" ? "videos" : "posts";
    delivered[key] = (delivered[key] ?? 0) + 1;
  }
  const freelancers = (members.data ?? []).filter((m) => m.role === "freelancer").map((m) => ({ id: m.user_id, name: names.get(m.user_id) ?? "Freelancer" }));

  return (
    <div className="max-w-6xl">
      <p className="mb-2 text-sm"><Link href="/kunden" className="text-zinc-500 hover:underline">← Kunden</Link></p>
      <PageHeader
        title={client.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={CLIENT_STATUS[client.status].tone}>{CLIENT_STATUS[client.status].label}</Badge>
            {client.industry && <span>{client.industry}</span>}
            {client.website && <a href={client.website} target="_blank" rel="noreferrer" className="hover:underline">{client.website.replace(/^https?:\/\//, "")}</a>}
          </span>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <VideoInboxCard orgId={s.orgId} clientId={id} stats={postStats} />
          {s.isStaff && activeContract && <DeliveryCard agreed={activeContract.deliverables} delivered={delivered} />}
          <OnboardingCard clientId={id} tasks={(tasks.data ?? []) as OnboardingTask[]} />
          <NotesCard clientId={id} notes={(notes.data ?? []) as Note[]} names={names} userId={s.userId} />
          <TimelineCard activities={(activities.data ?? []) as Activity[]} names={names} />
        </div>
        <div className="space-y-6">
          <SlotsCard clientId={id} slots={slots.data ?? []} canEdit={s.isStaff} />
          {s.isStaff && <ContractCard clientId={id} contract={activeContract} packages={(packages?.data ?? []) as Package[]} />}
          <ContactsCard clientId={id} contacts={(contacts.data ?? []) as ClientContact[]} />
          <BrandKitCard clientId={id} kit={(kit.data ?? null) as BrandKit | null} />
          {s.isAdmin && <AssignmentsCard clientId={id} freelancers={freelancers} assigned={new Set((assignments?.data ?? []).map((a) => a.user_id))} />}
          {s.isStaff && (
            <Card title="Stammdaten">
              <details>
                <summary className="cursor-pointer text-sm text-zinc-500">Bearbeiten</summary>
                <div className="mt-3"><ClientForm client={client} /></div>
              </details>
              {s.isAdmin && (
                <form action={deleteClientAction} className="mt-4 border-t border-zinc-200 pt-3">
                  <input type="hidden" name="client_id" value={id} />
                  <ConfirmSubmit message={`${client.name} mit allen Daten unwiderruflich löschen?`}>Kunde löschen</ConfirmSubmit>
                </form>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

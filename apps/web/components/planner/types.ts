import type { Platform } from "@/lib/slots";

export type PlannerPost = {
  id: string;
  clientId: string;
  clientName: string;
  title: string | null;
  caption: string | null;
  firstComment: string | null;
  status: string;
  platforms: Platform[];
  scheduledAt: string | null;
  thumbUrl: string | null;
  videoUrl: string | null;
  fileName: string | null;
  aiNote: string | null;
};

export type PlannerClient = { id: string; name: string };
export type PlannerSlot = { clientId: string; weekday: number; time: string; platforms: Platform[] };

export const STATUS_META: Record<string, { label: string; dot: string }> = {
  idea: { label: "Idee", dot: "bg-zinc-300" },
  in_progress: { label: "In Arbeit", dot: "bg-zinc-400" },
  internal_review: { label: "Freigabe offen", dot: "bg-pop-yellow" },
  client_review: { label: "Beim Kunden", dot: "bg-pop-yellow" },
  approved: { label: "Freigegeben", dot: "bg-brand-500" },
  scheduled: { label: "Geplant", dot: "bg-brand-500" },
  publishing: { label: "Wird gepostet", dot: "bg-pop-cyan" },
  published: { label: "Gepostet", dot: "bg-pop-lime" },
  failed: { label: "Fehler", dot: "bg-pop-pink" },
};

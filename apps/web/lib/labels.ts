import type { ClientStatus, DealStage, LeadSource, MemberRole } from "./types";

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Teammitglied",
  freelancer: "Freelancer",
  client: "Kunde",
};

export const CLIENT_STATUS: Record<ClientStatus, { label: string; tone: Tone }> = {
  onboarding: { label: "Onboarding", tone: "blue" },
  active: { label: "Aktiv", tone: "green" },
  paused: { label: "Pausiert", tone: "amber" },
  churned: { label: "Gekündigt", tone: "neutral" },
};

export const DEAL_STAGES: { key: DealStage; label: string }[] = [
  { key: "new", label: "Neu" },
  { key: "contacted", label: "Kontaktiert" },
  { key: "meeting", label: "Erstgespräch" },
  { key: "proposal", label: "Angebot gesendet" },
  { key: "negotiation", label: "Verhandlung" },
  { key: "won", label: "Gewonnen" },
  { key: "lost", label: "Verloren" },
];
export const OPEN_STAGES = DEAL_STAGES.filter((s) => s.key !== "won" && s.key !== "lost");
export const stageLabel = (s: DealStage) => DEAL_STAGES.find((x) => x.key === s)?.label ?? s;

export const LEAD_SOURCES: Record<LeadSource, string> = {
  website: "Website-Formular",
  instagram: "Instagram-DM",
  referral: "Empfehlung",
  cold_outreach: "Kaltakquise",
  ads: "Ads",
  event: "Event / Netzwerk",
  other: "Sonstiges",
};

export const DELIVERABLE_LABELS = {
  posts: "Posts",
  reels: "Reels",
  stories: "Stories",
  videos: "Videos",
  reports: "Reports",
} as const;

export type Tone = "neutral" | "green" | "blue" | "amber" | "red";

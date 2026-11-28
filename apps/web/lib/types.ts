// Hand-written row types until we generate them from the linked Supabase project
// (supabase gen types typescript > packages/db/src/types.ts).

export type MemberRole = "owner" | "admin" | "member" | "freelancer" | "client";
export type ClientStatus = "onboarding" | "active" | "paused" | "churned";
export type ContractStatus = "draft" | "active" | "ended";
export type DealStage = "new" | "contacted" | "meeting" | "proposal" | "negotiation" | "won" | "lost";
export type LeadSource = "website" | "instagram" | "referral" | "cold_outreach" | "ads" | "event" | "other";

export type Deliverables = Partial<Record<"posts" | "reels" | "stories" | "videos" | "reports", number>>;

export interface Client {
  id: string;
  org_id: string;
  name: string;
  status: ClientStatus;
  website: string | null;
  industry: string | null;
  address: string | null;
  vat_id: string | null;
  created_at: string;
}

export interface ClientContact {
  id: string;
  client_id: string;
  name: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
}

export interface Package {
  id: string;
  org_id: string;
  name: string;
  description: string | null;
  monthly_price_cents: number;
  deliverables: Deliverables;
  active: boolean;
}

export interface Contract {
  id: string;
  client_id: string;
  package_id: string | null;
  status: ContractStatus;
  monthly_retainer_cents: number;
  start_date: string;
  end_date: string | null;
  notice_period_days: number | null;
  deliverables: Deliverables;
  notes: string | null;
}

export interface BrandKit {
  client_id: string;
  colors: string[];
  fonts: string[];
  tone_of_voice: string | null;
  dos: string | null;
  donts: string | null;
  hashtag_sets: string[];
  sample_captions: string | null;
}

export interface Note {
  id: string;
  body: string;
  author_id: string | null;
  created_at: string;
}

export interface OnboardingTask {
  id: string;
  title: string;
  done: boolean;
  position: number;
  due_date: string | null;
}

export interface Activity {
  id: string;
  type: string;
  summary: string;
  actor_id: string | null;
  created_at: string;
}

export interface Deal {
  id: string;
  org_id: string;
  title: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  source: LeadSource;
  stage: DealStage;
  value_cents: number;
  probability: number;
  package_id: string | null;
  expected_close_date: string | null;
  next_step: string | null;
  next_step_at: string | null;
  lost_reason: string | null;
  owner_id: string | null;
  client_id: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
}

// Generated Supabase types live in ./types.ts:
//   supabase gen types typescript --local > packages/db/src/types.ts
export type MemberRole = "owner" | "admin" | "member" | "freelancer" | "client";
export type PostStatus =
  | "idea" | "in_progress" | "internal_review" | "client_review"
  | "approved" | "scheduled" | "publishing" | "published" | "failed";

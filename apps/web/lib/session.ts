import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { MemberRole } from "@/lib/types";

export type Session = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  role: MemberRole;
  isStaff: boolean;
  isAdmin: boolean;
};

async function loadMembership(supabase: Session["supabase"], userId: string) {
  const { data } = await supabase
    .from("memberships")
    .select("org_id, role, organizations(name)")
    .eq("user_id", userId)
    .neq("role", "client")
    .limit(1)
    .maybeSingle();
  return data as { org_id: string; role: MemberRole; organizations: { name: string } | null } | null;
}

/** Current user plus their team membership. Redirects to login / 2FA / onboarding when needed. */
export async function requireSession(): Promise<Session> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect("/auth/mfa");

  let membership = await loadMembership(supabase, auth.user.id);
  if (!membership) {
    // Pending invitations for this email become memberships on first visit.
    const { data: accepted } = await supabase.rpc("accept_invitations");
    if (accepted) membership = await loadMembership(supabase, auth.user.id);
  }
  if (!membership) redirect("/onboarding");

  const role = membership.role;
  return {
    supabase,
    userId: auth.user.id,
    email: auth.user.email ?? "",
    orgId: membership.org_id,
    orgName: membership.organizations?.name ?? "Organisation",
    role,
    isStaff: role === "owner" || role === "admin" || role === "member",
    isAdmin: role === "owner" || role === "admin",
  };
}

/** Same as requireSession but also blocks freelancers (sales, finance, settings). */
export async function requireStaff() {
  const s = await requireSession();
  if (!s.isStaff) redirect("/cockpit");
  return s;
}

export async function requireAdmin() {
  const s = await requireSession();
  if (!s.isAdmin) redirect("/einstellungen");
  return s;
}

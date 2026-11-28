import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth-shell";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Willkommen" };

async function OnboardingContent() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: accepted } = await supabase.rpc("accept_invitations");
  const { count } = await supabase.from("memberships").select("org_id", { count: "exact", head: true }).eq("user_id", auth.user.id);
  if (accepted || count) redirect("/cockpit");

  const { data: canBootstrap } = await supabase.rpc("can_bootstrap");
  if (!canBootstrap) {
    return (
      <AuthShell title="Kein Zugang" subtitle={`${auth.user.email} gehört noch zu keinem Team. Bitte lass dich von einem Admin einladen und melde dich danach erneut an.`}>
        <form action="/auth/signout" method="post">
          <button className="text-sm font-medium text-brand-600 hover:text-brand-700">Abmelden</button>
        </form>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Willkommen 👋" subtitle="Leg deine Agentur an. Du wirst automatisch Owner.">
      <OnboardingForm />
    </AuthShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-zinc-400">Lädt …</main>}>
      <OnboardingContent />
    </Suspense>
  );
}

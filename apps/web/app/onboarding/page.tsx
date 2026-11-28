import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
      <>
        <h1 className="mb-1 text-xl font-semibold">Kein Zugang</h1>
        <p className="mb-6 text-sm text-neutral-500">
          {auth.user.email} gehört noch zu keinem Team. Bitte lass dich von einem Admin einladen und melde dich danach erneut an.
        </p>
        <form action="/auth/signout" method="post">
          <button className="text-sm underline">Abmelden</button>
        </form>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Willkommen</h1>
      <p className="mb-6 text-sm text-neutral-500">Leg deine Agentur an. Du wirst automatisch Owner.</p>
      <OnboardingForm />
    </>
  );
}

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 p-6 dark:border-neutral-800">
        <Suspense fallback={<p className="text-sm text-neutral-500">Lädt …</p>}>
          <OnboardingContent />
        </Suspense>
      </div>
    </main>
  );
}

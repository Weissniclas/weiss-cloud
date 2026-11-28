import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Organisation anlegen" };

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 p-6 dark:border-neutral-800">
        <h1 className="mb-1 text-xl font-semibold">Willkommen</h1>
        <p className="mb-6 text-sm text-neutral-500">Leg deine Agentur an. Du wirst automatisch Owner.</p>
        <OnboardingForm />
      </div>
    </main>
  );
}

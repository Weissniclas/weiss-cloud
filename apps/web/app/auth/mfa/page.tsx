import { MfaChallenge } from "./mfa-challenge";

export const metadata = { title: "Zwei-Faktor-Code" };

export default function MfaPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 p-6 dark:border-neutral-800">
        <h1 className="mb-1 text-xl font-semibold">Zwei-Faktor-Code</h1>
        <p className="mb-6 text-sm text-neutral-500">Gib den 6-stelligen Code aus deiner Authenticator-App ein.</p>
        <MfaChallenge />
        <form action="/auth/signout" method="post" className="mt-4 text-center">
          <button className="text-sm text-neutral-500 underline-offset-4 hover:underline">Abmelden</button>
        </form>
      </div>
    </main>
  );
}

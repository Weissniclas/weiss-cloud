import { AuthShell } from "@/components/auth-shell";
import { MfaChallenge } from "./mfa-challenge";

export const metadata = { title: "Zwei-Faktor-Code" };

export default function MfaPage() {
  return (
    <AuthShell title="Zwei-Faktor-Code" subtitle="Gib den 6-stelligen Code aus deiner Authenticator-App ein.">
      <MfaChallenge />
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="text-sm font-medium text-zinc-500 hover:text-zinc-900">Abmelden</button>
      </form>
    </AuthShell>
  );
}

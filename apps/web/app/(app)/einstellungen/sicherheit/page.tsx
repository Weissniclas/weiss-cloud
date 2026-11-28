import { Card } from "@/components/ui";
import { MfaSetup } from "./mfa-setup";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Sicherheit" };

export default function SecurityPage() {
  return (
    <div className="space-y-6">
      <Card title="Passwort">
        <p className="mb-4 text-sm text-neutral-500">Ändere hier dein Start-Passwort in ein eigenes.</p>
        <PasswordForm />
      </Card>
      <Card title="Zwei-Faktor-Anmeldung (2FA)">
        <p className="mb-4 text-sm text-neutral-500">Nach dem Login fragt die App zusätzlich nach einem Code aus deiner Authenticator-App.</p>
        <MfaSetup />
      </Card>
    </div>
  );
}

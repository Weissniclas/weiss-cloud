import { Card } from "@/components/ui";
import { MfaSetup } from "./mfa-setup";

export const metadata = { title: "Sicherheit" };

export default function SecurityPage() {
  return (
    <Card title="Zwei-Faktor-Anmeldung (2FA)">
      <p className="mb-4 text-sm text-neutral-500">Nach dem Login-Link fragt die App zusätzlich nach einem Code aus deiner Authenticator-App.</p>
      <MfaSetup />
    </Card>
  );
}

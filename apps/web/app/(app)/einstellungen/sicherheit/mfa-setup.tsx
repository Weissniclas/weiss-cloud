"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Input } from "@/components/ui";

type Factor = { id: string; friendly_name?: string; status: string; created_at: string };

export function MfaSetup() {
  const router = useRouter();
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () => createClient().auth.mfa.listFactors().then(({ data }) => setFactors((data?.totp ?? []) as Factor[])),
    [],
  );
  useEffect(() => {
    let active = true;
    createClient().auth.mfa.listFactors().then(({ data }) => {
      if (active) setFactors((data?.totp ?? []) as Factor[]);
    });
    return () => {
      active = false;
    };
  }, []);

  async function start() {
    setError(null);
    const supabase = createClient();
    // Remove half-finished enrollments so a new one can start.
    const { data } = await supabase.auth.mfa.listFactors();
    for (const f of data?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const res = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toLocaleDateString("de-DE")}` });
    if (res.error) return setError(res.error.message);
    setEnroll({ id: res.data.id, qr: res.data.totp.qr_code, secret: res.data.totp.secret });
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!enroll) return;
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.trim() });
    if (error) return setError("Der Code stimmt nicht. Bitte nochmal versuchen.");
    setEnroll(null);
    setCode("");
    await load();
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("2FA wirklich entfernen?")) return;
    const { error } = await createClient().auth.mfa.unenroll({ factorId: id });
    if (error) return setError(error.message);
    await load();
  }

  const verified = (factors ?? []).filter((f) => f.status === "verified");

  return (
    <div className="space-y-4 text-sm">
      {factors === null ? (
        <p className="text-neutral-500">Lädt …</p>
      ) : verified.length > 0 ? (
        <ul className="space-y-2">
          {verified.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3">
              <span>✅ {f.friendly_name ?? "Authenticator-App"} aktiv</span>
              <Button variant="danger" onClick={() => remove(f.id)}>Entfernen</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-amber-700 dark:text-amber-400">2FA ist noch nicht eingerichtet. Laut Masterplan ist es für alle Teammitglieder Pflicht.</p>
      )}

      {enroll ? (
        <form onSubmit={verify} className="space-y-3">
          <p>1. Scanne den QR-Code mit einer Authenticator-App (z. B. 1Password, Google Authenticator, Authy).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR-Code für die Authenticator-App" className="h-44 w-44 rounded bg-white p-2" />
          <p className="text-xs text-neutral-500">Oder Schlüssel manuell eingeben: <code className="break-all">{enroll.secret}</code></p>
          <p>2. Gib den 6-stelligen Code aus der App ein:</p>
          <div className="flex gap-2">
            <Input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className="max-w-40 text-center tracking-[0.3em]" />
            <Button type="submit">Aktivieren</Button>
          </div>
        </form>
      ) : (
        verified.length === 0 && factors !== null && <Button onClick={start}>2FA einrichten</Button>
      )}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}

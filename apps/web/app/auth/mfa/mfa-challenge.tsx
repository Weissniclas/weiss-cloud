"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Input } from "@/components/ui";

export function MfaChallenge() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp.find((f) => f.status === "verified");
    if (listError || !factor) {
      setPending(false);
      setError(listError?.message ?? "Kein 2FA-Gerät gefunden.");
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    setPending(false);
    if (error) setError("Der Code stimmt nicht. Bitte nochmal versuchen.");
    else {
      router.replace("/cockpit");
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Input
        inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus
        placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)}
        className="text-center text-lg tracking-[0.4em]"
      />
      <Button type="submit" disabled={pending}>{pending ? "Prüfe …" : "Bestätigen"}</Button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

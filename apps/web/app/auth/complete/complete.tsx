"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";

export function CompleteLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const next = safeNext(params.get("next"));
    const session =
      access_token && refresh_token
        ? createClient().auth.setSession({ access_token, refresh_token })
        : Promise.resolve({ error: { message: hash.get("error_description") ?? "Der Link ist ungültig oder abgelaufen." } });
    session.then(({ error }) => {
      if (error) setError(error.message);
      else {
        window.history.replaceState(null, "", window.location.pathname);
        router.replace(next);
        router.refresh();
      }
    });
  }, [params, router]);

  return error ? (
    <div className="space-y-3 text-sm">
      <p className="text-red-600">{error}</p>
      <a href="/login" className="underline">Neuen Login-Link anfordern</a>
    </div>
  ) : (
    <p className="text-sm text-neutral-500">Du wirst angemeldet …</p>
  );
}

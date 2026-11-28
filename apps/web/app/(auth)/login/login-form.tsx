"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Input } from "@/components/ui";
import { sendMagicLink, signInWithPassword, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"password" | "link">("password");
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, initial);
  const [linkState, linkAction, linkPending] = useActionState(sendMagicLink, initial);
  const authError = params.get("error");
  const next = params.get("next") ?? "";

  if (mode === "link" && linkState.status === "sent") {
    return <p className="rounded-2xl bg-lime-50 p-4 text-sm text-lime-800 ring-1 ring-lime-200">{linkState.message}</p>;
  }

  const state = mode === "password" ? pwState : linkState;
  return (
    <div className="flex flex-col gap-4">
      <form action={mode === "password" ? pwAction : linkAction} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-zinc-700">E-Mail</span>
          <Input name="email" type="email" required autoComplete="email" placeholder="du@agentur.de" />
        </label>
        {mode === "password" && (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-zinc-700">Passwort</span>
            <Input name="password" type="password" required autoComplete="current-password" />
          </label>
        )}
        <Button type="submit" disabled={pwPending || linkPending} className="mt-1">
          {mode === "password" ? (pwPending ? "Anmelden …" : "Anmelden") : linkPending ? "Wird gesendet …" : "Login-Link senden"}
        </Button>
        {(state.status === "error" || authError) && (
          <p className="text-sm text-red-600">{state.message ?? "Der Login-Link ist ungültig oder abgelaufen."}</p>
        )}
      </form>
      <button
        type="button"
        onClick={() => setMode(mode === "password" ? "link" : "password")}
        className="text-center text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        {mode === "password" ? "Stattdessen Login-Link per E-Mail" : "Mit Passwort anmelden"}
      </button>
    </div>
  );
}

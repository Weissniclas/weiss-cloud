"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { sendMagicLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm() {
  const [state, action, pending] = useActionState(sendMagicLink, initial);
  const params = useSearchParams();
  const authError = params.get("error");

  if (state.status === "sent") {
    return <p className="rounded-md bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{state.message}</p>;
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <label htmlFor="email" className="text-sm font-medium">E-Mail</label>
      <input
        id="email" name="email" type="email" required autoComplete="email" placeholder="du@agentur.de"
        className="rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-900 dark:border-neutral-700 dark:focus:border-neutral-200"
      />
      <button
        type="submit" disabled={pending}
        className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-neutral-900"
      >
        {pending ? "Wird gesendet …" : "Login-Link senden"}
      </button>
      {(state.status === "error" || authError) && (
        <p className="text-sm text-red-600">{state.message ?? "Der Login-Link ist ungültig oder abgelaufen."}</p>
      )}
    </form>
  );
}

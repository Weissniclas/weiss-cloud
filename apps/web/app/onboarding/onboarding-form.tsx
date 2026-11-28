"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { createOrganization, type OnboardingState } from "./actions";

export function OnboardingForm() {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(createOrganization, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="name" className="text-sm font-medium text-zinc-700">Name der Agentur</label>
      <Input id="name" name="name" required minLength={2} placeholder="Weiss Media" />
      <Button type="submit" disabled={pending} className="mt-1">{pending ? "Wird angelegt …" : "Organisation anlegen"}</Button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

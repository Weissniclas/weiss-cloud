"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/form";
import { Button } from "./index";

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Form bound to a server action that returns { error } / { ok, message }. */
export function ActionForm({
  action, children, className, resetOnSuccess = false, onSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
      {state.ok && state.message && <p className="mt-2 text-sm text-emerald-600">{state.message}</p>}
    </form>
  );
}

export function SubmitButton({ children, variant, className }: { children: ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant} className={className}>
      {pending ? "…" : children}
    </Button>
  );
}

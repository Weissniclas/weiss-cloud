"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./index";

/** Submit button that asks for confirmation first. */
export function ConfirmSubmit({ children, message, variant = "danger" }: { children: React.ReactNode; message: string; variant?: "danger" | "ghost" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "…" : children}
    </Button>
  );
}

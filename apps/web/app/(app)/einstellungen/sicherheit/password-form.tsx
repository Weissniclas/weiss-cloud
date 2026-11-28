"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Input } from "@/components/ui";

export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const password = String(fd.get("password") ?? "");
    if (password.length < 10) return setMsg({ ok: false, text: "Mindestens 10 Zeichen." });
    if (password !== fd.get("confirm")) return setMsg({ ok: false, text: "Die Passwörter stimmen nicht überein." });
    setPending(true);
    const { error } = await createClient().auth.updateUser({ password });
    setPending(false);
    if (error) return setMsg({ ok: false, text: error.message });
    form.reset();
    setMsg({ ok: true, text: "Passwort geändert." });
  }

  return (
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-3 text-sm">
      <Input name="password" type="password" autoComplete="new-password" placeholder="Neues Passwort (min. 10 Zeichen)" required />
      <Input name="confirm" type="password" autoComplete="new-password" placeholder="Wiederholen" required />
      <div><Button type="submit" disabled={pending}>{pending ? "Speichere …" : "Passwort ändern"}</Button></div>
      {msg && <p className={msg.ok ? "text-emerald-600" : "text-red-600"}>{msg.text}</p>}
    </form>
  );
}

import { CalendarDays, Handshake, Sparkles, Users } from "lucide-react";
import { Logo } from "./logo";

/** Split layout for login/onboarding/2FA: form left, colorful brand panel right. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen grid-cols-1 bg-[#fbfaf7] lg:grid-cols-[1fr_1.05fr]">
      <div className="flex min-w-0 flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </div>
        <p className="text-xs text-zinc-400">
          <a href="/impressum" className="hover:text-zinc-600">Impressum</a> · <a href="/datenschutz" className="hover:text-zinc-600">Datenschutz</a>
        </p>
      </div>
      <div className="ink-surface relative hidden overflow-hidden lg:block">
        <div className="absolute right-14 top-14 h-px w-40 bg-gradient-to-r from-transparent via-brand-400/60 to-transparent" />
        <div className="relative flex h-full flex-col justify-end gap-8 p-14 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300">Agency Cloud</p>
          <p className="-mt-4 max-w-md text-4xl font-semibold leading-tight tracking-[-0.02em]">Ein System statt <span className="brand-gradient-text">15 Tools.</span></p>
          <div className="grid max-w-md grid-cols-2 gap-3 text-sm">
            {[
              { icon: Users, label: "Kunden & Verträge" },
              { icon: Handshake, label: "Sales-Pipeline" },
              { icon: CalendarDays, label: "Content & Freigaben" },
              { icon: Sparkles, label: "Automatisierung" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2.5 rounded-2xl bg-white/[0.04] px-4 py-3 text-ink-100 ring-1 ring-white/[0.08]">
                <Icon size={16} className="text-brand-300" /> {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

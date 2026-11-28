import { LogOut } from "lucide-react";
import { NavLinks } from "@/components/nav-links";
import { ROLE_LABELS } from "@/lib/labels";
import { requireSession } from "@/lib/session";

export async function Sidebar() {
  const s = await requireSession();
  const initials = (s.email[0] ?? "?").toUpperCase();
  return (
    <>
      <NavLinks isStaff={s.isStaff} />
      <div className="flex items-center gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-2.5 md:mt-auto">
        <span className="brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white">{initials}</span>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate text-sm font-semibold text-zinc-900">{s.orgName}</p>
          <p className="truncate text-zinc-500">{ROLE_LABELS[s.role]} · {s.email}</p>
        </div>
        <form action="/auth/signout" method="post">
          <button title="Abmelden" aria-label="Abmelden" className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white hover:text-zinc-900">
            <LogOut size={16} />
          </button>
        </form>
      </div>
    </>
  );
}

export async function SessionGate({ children }: { children: React.ReactNode }) {
  await requireSession();
  return <>{children}</>;
}

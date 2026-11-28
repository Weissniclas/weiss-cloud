import { NavLinks } from "@/components/nav-links";
import { ROLE_LABELS } from "@/lib/labels";
import { requireSession } from "@/lib/session";

export async function Sidebar() {
  const s = await requireSession();
  return (
    <>
      <NavLinks isStaff={s.isStaff} />
      <div className="flex items-center justify-between gap-3 text-sm md:mt-auto md:flex-col md:items-start md:px-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{s.orgName}</p>
          <p className="truncate text-neutral-500">{s.email} · {ROLE_LABELS[s.role]}</p>
        </div>
        <form action="/auth/signout" method="post">
          <button className="text-neutral-500 underline-offset-4 hover:underline">Abmelden</button>
        </form>
      </div>
    </>
  );
}

export async function SessionGate({ children }: { children: React.ReactNode }) {
  await requireSession();
  return <>{children}</>;
}

import { Suspense } from "react";
import { NavLinks } from "@/components/nav-links";
import { MembershipGate, UserBar } from "./user-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-4 border-b border-neutral-200 p-4 md:w-60 md:shrink-0 md:border-b-0 md:border-r dark:border-neutral-800">
        <p className="px-3 text-lg font-semibold">Weiss Cloud</p>
        <NavLinks />
        <div className="md:mt-auto md:px-3">
          <Suspense fallback={<p className="text-sm text-neutral-500">…</p>}>
            <UserBar />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <Suspense fallback={<p className="text-sm text-neutral-500">Lädt …</p>}>
          <MembershipGate>{children}</MembershipGate>
        </Suspense>
      </main>
    </div>
  );
}

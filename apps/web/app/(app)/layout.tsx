import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { NavSkeleton } from "@/components/nav-skeleton";
import { SessionGate, Sidebar } from "./user-bar";

function MainFallback() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-56 rounded-lg bg-zinc-100" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-2xl bg-zinc-100" />)}
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <aside className="flex flex-col gap-5 border-b border-zinc-100 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r md:px-4 md:py-6">
        <Link href="/cockpit" className="px-2"><Logo /></Link>
        <Suspense fallback={<NavSkeleton />}>
          <Sidebar />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 bg-zinc-50/40 px-4 py-6 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<MainFallback />}>
            <SessionGate>{children}</SessionGate>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

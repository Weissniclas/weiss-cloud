import { Suspense } from "react";
import { NavSkeleton } from "@/components/nav-skeleton";
import { SessionGate, Sidebar } from "./user-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 md:flex-row dark:bg-neutral-900">
      <aside className="flex flex-col gap-4 border-b border-neutral-200 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r dark:border-neutral-800 dark:bg-neutral-950">
        <p className="px-3 text-lg font-semibold">Weiss Cloud</p>
        <Suspense fallback={<NavSkeleton />}>
          <Sidebar />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Suspense fallback={<p className="text-sm text-neutral-500">Lädt …</p>}>
          <SessionGate>{children}</SessionGate>
        </Suspense>
      </main>
    </div>
  );
}

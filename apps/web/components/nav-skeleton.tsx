import { MODULES } from "@/lib/modules";

/** Static nav shown while the session loads (no URL access, so it can be prerendered). */
export function NavSkeleton() {
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:overflow-visible md:px-0" aria-busy>
      {MODULES.map((m) => (
        <span key={m.slug} className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-neutral-400">{m.label}</span>
      ))}
    </nav>
  );
}

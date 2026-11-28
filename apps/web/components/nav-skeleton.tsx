import { MODULES } from "@/lib/modules";
import { MODULE_ICONS } from "./module-icon";

/** Static nav shown while the session loads (no URL access, so it can be prerendered). */
export function NavSkeleton() {
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:px-0" aria-busy>
      {MODULES.map((m) => {
        const Icon = MODULE_ICONS[m.slug];
        return (
          <span key={m.slug} className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-[13.5px] font-medium text-ink-500">
            <Icon size={17} strokeWidth={1.9} /> {m.label}
          </span>
        );
      })}
    </nav>
  );
}

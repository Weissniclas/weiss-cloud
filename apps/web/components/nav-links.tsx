"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "@/lib/modules";
import { MODULE_ICONS } from "./module-icon";

export function NavLinks({ isStaff = true }: { isStaff?: boolean }) {
  const pathname = usePathname();
  const modules = MODULES.filter((m) => isStaff || m.access === "team");
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:px-0">
      {modules.map((m) => {
        const active = pathname === `/${m.slug}` || pathname.startsWith(`/${m.slug}/`);
        const Icon = MODULE_ICONS[m.slug];
        return (
          <Link
            key={m.slug}
            href={`/${m.slug}`}
            className={`group relative flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
              active ? "bg-white/[0.07] text-white" : "text-ink-300 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            {active && <span className="absolute inset-y-2 left-0 hidden w-[3px] rounded-full bg-brand-400 md:block" />}
            <Icon size={17} strokeWidth={1.9} className={active ? "text-brand-300" : "text-ink-400 transition group-hover:text-ink-200"} />
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}

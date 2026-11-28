"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "@/lib/modules";
import { ACCENT } from "@/lib/accents";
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
            className={`group flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${
              active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                active ? "bg-white text-brand-600 shadow-xs ring-1 ring-brand-100" : `${ACCENT[m.accent].text} group-hover:bg-white group-hover:shadow-xs`
              }`}
            >
              <Icon size={16} strokeWidth={2.2} />
            </span>
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}

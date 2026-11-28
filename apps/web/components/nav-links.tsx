"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "@/lib/modules";

export function NavLinks({ isStaff = true }: { isStaff?: boolean }) {
  const pathname = usePathname();
  const modules = MODULES.filter((m) => isStaff || m.access === "team");
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:overflow-visible md:px-0">
      {modules.map((m) => {
        const active = pathname === `/${m.slug}` || pathname.startsWith(`/${m.slug}/`);
        return (
          <Link
            key={m.slug}
            href={`/${m.slug}`}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${
              active
                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900"
            }`}
          >
            {m.label}
          </Link>
        );
      })}
    </nav>
  );
}

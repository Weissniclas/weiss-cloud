"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "@/lib/modules";

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {MODULES.map((m) => {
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

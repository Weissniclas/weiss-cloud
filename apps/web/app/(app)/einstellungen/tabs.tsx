"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/einstellungen", label: "Team" },
  { href: "/einstellungen/pakete", label: "Pakete" },
  { href: "/einstellungen/sicherheit", label: "Sicherheit" },
  { href: "/einstellungen/mac-sync", label: "Mac-Sync" },
];

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-6 inline-flex gap-1 rounded-xl bg-zinc-100/80 p-1">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${active ? "bg-white text-brand-700 shadow-xs" : "text-zinc-500 hover:text-zinc-900"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}

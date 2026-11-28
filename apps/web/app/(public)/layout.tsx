import Link from "next/link";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <article className="space-y-4 text-sm leading-relaxed [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold">
        {children}
      </article>
      <footer className="mt-12 flex flex-wrap gap-4 border-t border-neutral-200 pt-4 text-xs text-neutral-500 dark:border-neutral-800">
        <Link href="/impressum">Impressum</Link>
        <Link href="/datenschutz">Datenschutz</Link>
        <Link href="/agb">Nutzungsbedingungen</Link>
        <Link href="/datenloeschung">Datenlöschung</Link>
      </footer>
    </div>
  );
}

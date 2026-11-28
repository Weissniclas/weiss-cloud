import { MODULES, type ModuleSlug } from "@/lib/modules";

export function ModulePlaceholder({ slug }: { slug: ModuleSlug }) {
  const m = MODULES.find((x) => x.slug === slug)!;
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold">{m.label}</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">{m.description}</p>
      <p className="mt-6 inline-block rounded-md border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-500 dark:border-neutral-700">
        Kommt in Phase {m.phase} (siehe docs/MASTERPLAN.md)
      </p>
    </div>
  );
}

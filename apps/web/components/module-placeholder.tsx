import { Sparkles } from "lucide-react";
import { MODULES, type ModuleSlug } from "@/lib/modules";
import { ACCENT } from "@/lib/accents";
import { MODULE_ICONS } from "./module-icon";

export function ModulePlaceholder({ slug }: { slug: ModuleSlug }) {
  const m = MODULES.find((x) => x.slug === slug)!;
  const Icon = MODULE_ICONS[slug];
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md text-center">
        <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${ACCENT[m.accent].chip}`}><Icon size={26} strokeWidth={2} /></span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-950">{m.label}</h1>
        <p className="mt-2 text-sm text-zinc-500">{m.description}</p>
        <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-100">
          <Sparkles size={13} /> Kommt in Phase {m.phase}
        </p>
      </div>
    </div>
  );
}

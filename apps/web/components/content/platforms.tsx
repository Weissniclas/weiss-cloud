import type { Platform } from "@/lib/slots";

export const PLATFORM_LABELS: Record<Platform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  youtube: "YouTube",
};
export const ALL_PLATFORMS = Object.keys(PLATFORM_LABELS) as Platform[];

const COLORS: Record<Platform, string> = {
  instagram: "bg-pink-50 text-pop-pink ring-pink-100",
  facebook: "bg-sky-50 text-sky-600 ring-sky-100",
  tiktok: "bg-zinc-100 text-zinc-800 ring-zinc-200",
  linkedin: "bg-sky-50 text-sky-700 ring-sky-100",
  youtube: "bg-red-50 text-red-600 ring-red-100",
};

export function PlatformChips({ platforms }: { platforms: Platform[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {platforms.map((p) => (
        <span key={p} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${COLORS[p]}`}>{PLATFORM_LABELS[p]}</span>
      ))}
    </span>
  );
}

export function PlatformCheckboxes({ selected, prefix = "p_" }: { selected: Platform[]; prefix?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ALL_PLATFORMS.map((p) => (
        <label key={p} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700">
          <input type="checkbox" name={`${prefix}${p}`} defaultChecked={selected.includes(p)} className="accent-brand-600" />
          {PLATFORM_LABELS[p]}
        </label>
      ))}
    </div>
  );
}

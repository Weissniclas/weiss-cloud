// One accent per module; full class strings so Tailwind picks them up.
export type Accent = "brand" | "pink" | "cyan" | "lime" | "orange" | "yellow" | "zinc";

export const ACCENT: Record<Accent, { chip: string; text: string; dot: string; ring: string }> = {
  brand: { chip: "bg-brand-50 text-brand-600", text: "text-brand-600", dot: "bg-brand-500", ring: "ring-brand-200" },
  pink: { chip: "bg-pink-50 text-pop-pink", text: "text-pop-pink", dot: "bg-pop-pink", ring: "ring-pink-200" },
  cyan: { chip: "bg-sky-50 text-pop-cyan", text: "text-pop-cyan", dot: "bg-pop-cyan", ring: "ring-sky-200" },
  lime: { chip: "bg-lime-50 text-lime-600", text: "text-lime-600", dot: "bg-pop-lime", ring: "ring-lime-200" },
  orange: { chip: "bg-orange-50 text-pop-orange", text: "text-pop-orange", dot: "bg-pop-orange", ring: "ring-orange-200" },
  yellow: { chip: "bg-amber-50 text-amber-500", text: "text-amber-500", dot: "bg-pop-yellow", ring: "ring-amber-200" },
  zinc: { chip: "bg-zinc-100 text-zinc-600", text: "text-zinc-600", dot: "bg-zinc-400", ring: "ring-zinc-200" },
};

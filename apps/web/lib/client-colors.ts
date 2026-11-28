// Stable color per client (hash of the id) for calendar cards and chips.
const PALETTE = [
  { bar: "bg-brand-500", soft: "bg-brand-50", text: "text-brand-700", ring: "ring-brand-200" },
  { bar: "bg-pop-pink", soft: "bg-pink-50", text: "text-pink-700", ring: "ring-pink-200" },
  { bar: "bg-pop-cyan", soft: "bg-sky-50", text: "text-sky-700", ring: "ring-sky-200" },
  { bar: "bg-pop-orange", soft: "bg-orange-50", text: "text-orange-700", ring: "ring-orange-200" },
  { bar: "bg-pop-lime", soft: "bg-lime-50", text: "text-lime-700", ring: "ring-lime-200" },
  { bar: "bg-pop-yellow", soft: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-200" },
  { bar: "bg-emerald-500", soft: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200" },
  { bar: "bg-indigo-500", soft: "bg-indigo-50", text: "text-indigo-700", ring: "ring-indigo-200" },
] as const;

export type ClientColor = (typeof PALETTE)[number];

/** Distinct colors for a known client list (sorted by name), so neighbours never share a color. */
export function clientColorMap(clients: { id: string; name: string }[]) {
  const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, "de"));
  return new Map(sorted.map((c, i) => [c.id, PALETTE[i % PALETTE.length]]));
}

export function clientColor(id: string): ClientColor {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

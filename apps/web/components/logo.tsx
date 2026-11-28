export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="brand-gradient flex h-8 w-8 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm shadow-brand-500/30">W</span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-zinc-900">
          Weiss <span className="brand-gradient-text">Cloud</span>
        </span>
      )}
    </span>
  );
}

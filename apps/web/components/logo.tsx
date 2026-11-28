export function Logo({ compact = false, onDark = false }: { compact?: boolean; onDark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="brand-gradient flex h-8 w-8 items-center justify-center rounded-[10px] text-sm font-semibold text-ink-950 shadow-sm shadow-brand-700/30 ring-1 ring-inset ring-white/30">W</span>
      {!compact && (
        <span className={`text-[15px] font-semibold tracking-[-0.01em] ${onDark ? "text-white" : "text-ink-900"}`}>
          Weiss <span className="brand-gradient-text">Cloud</span>
        </span>
      )}
    </span>
  );
}

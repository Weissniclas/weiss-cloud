import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import type { Tone } from "@/lib/labels";
import { ACCENT, type Accent } from "@/lib/accents";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const field =
  "w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 shadow-xs outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 disabled:opacity-60";

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={cx(field, props.className)} />;
}
export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea rows={3} {...props} className={cx(field, "leading-relaxed", props.className)} />;
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cx(field, "pr-8", props.className)} />;
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx("flex flex-col gap-1.5 text-sm", className)}>
      <span className="font-medium text-zinc-700">{label}</span>
      {children}
      {hint && <span className="text-xs text-zinc-400">{hint}</span>}
    </label>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";
const variants: Record<Variant, string> = {
  primary: "bg-ink-900 text-white shadow-sm shadow-ink-900/20 ring-1 ring-inset ring-white/10 hover:bg-ink-800",
  secondary: "border border-zinc-200 bg-white text-ink-800 shadow-xs hover:border-brand-300 hover:bg-brand-50/40",
  ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
  danger: "text-red-600 hover:bg-red-50",
};
export function buttonClass(variant: Variant = "primary", className?: string) {
  return cx(buttonBase, variants[variant], className);
}
export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}
export function ButtonLink({ variant = "primary", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...props} className={buttonClass(variant, className)} />;
}

export function Card({
  title, actions, children, className, icon: Icon, accent = "brand",
}: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; icon?: LucideIcon; accent?: Accent }) {
  return (
    <section className={cx("rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && (
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              {Icon && <span className={cx("flex h-7 w-7 items-center justify-center rounded-lg", ACCENT[accent].chip)}><Icon size={15} strokeWidth={2.2} /></span>}
              {title}
            </h2>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const tones: Record<Tone, string> = {
  neutral: "bg-zinc-100 text-zinc-700",
  green: "bg-lime-100 text-lime-800",
  blue: "bg-sky-100 text-sky-700",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-pink-100 text-pink-700",
};
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>}
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">{title}</h1>
        {description && <div className="mt-1.5 text-sm text-zinc-500">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children, icon: Icon }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/50 p-10 text-center text-sm text-zinc-500">
      {Icon && <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-zinc-400 shadow-xs ring-1 ring-zinc-200"><Icon size={18} /></span>}
      {children}
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon, accent = "brand" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; accent?: Accent }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-zinc-500">{label}</p>
        {Icon && <span className={cx("flex h-8 w-8 items-center justify-center rounded-xl", ACCENT[accent].chip)}><Icon size={16} strokeWidth={2.2} /></span>}
      </div>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink-950">{value}</p>
      {hint && <p className="mt-2 text-xs text-zinc-500">{hint}</p>}
      <span className={cx("absolute inset-x-0 bottom-0 h-0.5 opacity-80", ACCENT[accent].dot)} />
    </div>
  );
}

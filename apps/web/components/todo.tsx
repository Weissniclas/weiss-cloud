/** Marks text the agency still has to fill in (visible, so nothing goes live by accident). */
export function Todo({ children }: { children: React.ReactNode }) {
  return <mark className="rounded bg-amber-200 px-1 text-amber-950">[{children}]</mark>;
}

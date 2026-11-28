// Only allow same-site relative redirects after login.
export function safeNext(next: string | null | undefined, fallback = "/cockpit") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

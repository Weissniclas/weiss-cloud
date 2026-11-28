const TZ = "Europe/Berlin";

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euroExact = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export function formatCents(cents: number | null | undefined, exact = false) {
  return (exact ? euroExact : euro).format((cents ?? 0) / 100);
}

/** "1.234,50" or "1234.5" -> cents. Returns null for empty/invalid input. */
export function parseEuroToCents(input: FormDataEntryValue | null): number | null {
  const raw = String(input ?? "").trim().replace(/\s|€/g, "");
  if (!raw) return null;
  // German input: "1.234,50" and "2.500" (dots = thousands); otherwise "1234.5".
  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(raw)
      ? raw.replace(/\./g, "")
      : raw;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function centsToInput(cents: number | null | undefined) {
  if (cents == null) return "";
  return (cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: false });
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "–";
  // Plain dates (YYYY-MM-DD) are calendar dates, not instants.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return d.toLocaleDateString("de-DE", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "–";
  return new Date(value).toLocaleString("de-DE", {
    timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

/** Today's calendar date in Berlin as YYYY-MM-DD. */
export function todayBerlin() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

function berlinOffsetMs(d: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - d.getTime();
}

/** First day of the current Berlin month as an ISO instant (UTC). */
export function startOfMonthBerlinIso() {
  const [y, m] = todayBerlin().split("-");
  const probe = new Date(`${y}-${m}-01T00:00:00Z`);
  return new Date(probe.getTime() - berlinOffsetMs(probe)).toISOString();
}

/** ISO instant n days before now. */
export function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 864e5).toISOString();
}

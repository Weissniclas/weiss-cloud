const TZ = "Europe/Berlin";

function parts(d: Date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  ) as Record<string, string>;
}

/** Berlin wall-clock date + time ("2026-12-01", "18:00") -> UTC ISO instant (DST-safe). */
export function berlinToUtcIso(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes handle the offset change around DST switches.
  let t = guess;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(t));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    t = guess - (asUtc - t);
  }
  return new Date(t).toISOString();
}

/** Berlin calendar date (YYYY-MM-DD) and ISO weekday (1 = Monday) of an instant. */
export function berlinDateInfo(instant: Date) {
  const p = parts(instant);
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) + 1;
  return { date: `${p.year}-${p.month}-${p.day}`, weekday, time: `${p.hour}:${p.minute}` };
}

export function addDaysToDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

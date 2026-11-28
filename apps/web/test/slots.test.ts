import { describe, expect, it } from "vitest";
import { berlinDateInfo, berlinToUtcIso } from "../lib/berlin-time";
import { nextFreeSlot, type Slot } from "../lib/slots";

describe("berlinToUtcIso", () => {
  it("handles winter and summer time", () => {
    expect(berlinToUtcIso("2026-12-01", "18:00")).toBe("2026-12-01T17:00:00.000Z");
    expect(berlinToUtcIso("2026-07-01", "18:00")).toBe("2026-07-01T16:00:00.000Z");
    expect(berlinToUtcIso("2027-03-28", "09:00")).toBe("2027-03-28T07:00:00.000Z"); // DST start day
  });
  it("round-trips through berlinDateInfo", () => {
    const info = berlinDateInfo(new Date(berlinToUtcIso("2026-11-30", "07:30")));
    expect(info).toEqual({ date: "2026-11-30", weekday: 1, time: "07:30" });
  });
});

describe("nextFreeSlot", () => {
  const slots: Slot[] = [
    { weekday: 1, time_of_day: "18:00:00", platforms: ["instagram"], active: true }, // Monday
    { weekday: 3, time_of_day: "12:00:00", platforms: ["instagram", "tiktok"], active: true }, // Wednesday
    { weekday: 5, time_of_day: "18:00:00", platforms: ["facebook"], active: false },
  ];
  // Saturday 28.11.2026 15:00 Berlin
  const now = new Date("2026-11-28T14:00:00Z");

  it("picks the next active slot", () => {
    expect(nextFreeSlot(slots, [], now)).toEqual({ at: "2026-11-30T17:00:00.000Z", platforms: ["instagram"] });
  });
  it("skips taken slots", () => {
    expect(nextFreeSlot(slots, ["2026-11-30T17:00:00.000Z"], now)?.at).toBe("2026-12-02T11:00:00.000Z");
  });
  it("respects the lead time on the same day", () => {
    const mondayAfternoon = new Date("2026-11-30T16:30:00Z"); // 17:30 Berlin, slot at 18:00 is < 60 min away
    expect(nextFreeSlot(slots, [], mondayAfternoon)?.at).toBe("2026-12-02T11:00:00.000Z");
  });
  it("returns null without active slots", () => {
    expect(nextFreeSlot([{ ...slots[2] }], [], now)).toBeNull();
  });
});

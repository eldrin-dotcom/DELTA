import { describe, expect, it } from "vitest";
import { MAX_SHIELDS, closeDays, isDayCleared } from "@/lib/game/day-close";
import type { DayResult } from "@/lib/game/types";

describe("isDayCleared", () => {
  it("requires at least one anchor/assigned quest and all of them completed (full or min)", () => {
    expect(isDayCleared([])).toBe(false);
    expect(
      isDayCleared([
        { slot: "extra", status: "full" },
        { slot: "redemption", status: "full" },
      ]),
    ).toBe(false);
    expect(
      isDayCleared([
        { slot: "anchor", status: "full" },
        { slot: "assigned", status: "min" },
        { slot: "extra", status: "pending" },
        { slot: "redemption", status: "pending" },
      ]),
    ).toBe(true);
    expect(
      isDayCleared([
        { slot: "anchor", status: "full" },
        { slot: "assigned", status: "pending" },
      ]),
    ).toBe(false);
  });
});

describe("closeDays", () => {
  it("returns empty results and preserves state when there are no unclosed days", () => {
    const out = closeDays({
      previousResult: null,
      debuffActive: false,
      unclosedDays: [],
      clearedByDay: {},
    });
    expect(out).toEqual({
      results: [],
      debuffActive: false,
      newlyDebuffed: false,
      lastClosedDay: null,
    });
  });

  it("increments streak on cleared days and earns a shield every 7th clear up to max 2", () => {
    expect(MAX_SHIELDS).toBe(2);
    const days = Array.from({ length: 21 }, (_, i) => {
      const d = String(i + 1).padStart(2, "0");
      return `2027-01-${d}`;
    });
    const clearedByDay = Object.fromEntries(days.map((d) => [d, true]));

    const out = closeDays({
      previousResult: null,
      debuffActive: false,
      unclosedDays: days,
      clearedByDay,
    });

    expect(out.results[5]).toEqual({
      day: "2027-01-06",
      outcome: "cleared",
      streakAfter: 6,
      shieldsAfter: 0,
    });
    expect(out.results[6]).toEqual({
      day: "2027-01-07",
      outcome: "cleared",
      streakAfter: 7,
      shieldsAfter: 1,
    });
    expect(out.results[13]).toEqual({
      day: "2027-01-14",
      outcome: "cleared",
      streakAfter: 14,
      shieldsAfter: 2,
    });
    // Day 21 stays capped at 2 shields
    expect(out.results[20]).toEqual({
      day: "2027-01-21",
      outcome: "cleared",
      streakAfter: 21,
      shieldsAfter: 2,
    });
    expect(out.lastClosedDay).toBe("2027-01-21");
  });

  it("consumes a shield on a miss and keeps streak intact", () => {
    const prev: DayResult = {
      day: "2027-01-07",
      outcome: "cleared",
      streakAfter: 7,
      shieldsAfter: 1,
    };

    const out = closeDays({
      previousResult: prev,
      debuffActive: false,
      unclosedDays: ["2027-01-08"],
      clearedByDay: { "2027-01-08": false },
    });

    expect(out.results).toEqual([
      {
        day: "2027-01-08",
        outcome: "shielded",
        streakAfter: 7,
        shieldsAfter: 0,
      },
    ]);
    expect(out.debuffActive).toBe(false);
    expect(out.newlyDebuffed).toBe(false);
  });

  it("issues warning on first unshielded miss (pausing streak), then debuff on second consecutive miss", () => {
    const prev: DayResult = {
      day: "2027-01-05",
      outcome: "cleared",
      streakAfter: 5,
      shieldsAfter: 0,
    };

    const out = closeDays({
      previousResult: prev,
      debuffActive: false,
      unclosedDays: ["2027-01-06", "2027-01-07"],
      clearedByDay: {}, // missing entries (no app usage) count as misses
    });

    expect(out.results).toEqual([
      {
        day: "2027-01-06",
        outcome: "warning",
        streakAfter: 5,
        shieldsAfter: 0,
      },
      {
        day: "2027-01-07",
        outcome: "debuffed",
        streakAfter: 0,
        shieldsAfter: 0,
      },
    ]);
    expect(out.debuffActive).toBe(true);
    expect(out.newlyDebuffed).toBe(true);
  });

  it("treats a shielded miss as absorbed so the following miss is only a warning", () => {
    const prev: DayResult = {
      day: "2027-01-07",
      outcome: "cleared",
      streakAfter: 7,
      shieldsAfter: 1,
    };

    const out = closeDays({
      previousResult: prev,
      debuffActive: false,
      unclosedDays: ["2027-01-08", "2027-01-09", "2027-01-10"],
      clearedByDay: {},
    });

    expect(out.results.map((r) => r.outcome)).toEqual([
      "shielded",
      "warning",
      "debuffed",
    ]);
    expect(out.results[1]?.streakAfter).toBe(7);
    expect(out.results[2]?.streakAfter).toBe(0);
    expect(out.debuffActive).toBe(true);
  });

  it("gives warning (not debuff) if the very first day is missed", () => {
    const out = closeDays({
      previousResult: null,
      debuffActive: false,
      unclosedDays: ["2027-01-01"],
      clearedByDay: { "2027-01-01": false },
    });

    expect(out.results).toEqual([
      {
        day: "2027-01-01",
        outcome: "warning",
        streakAfter: 0,
        shieldsAfter: 0,
      },
    ]);
    expect(out.debuffActive).toBe(false);
  });

  it("keeps streak alive if user clears the day after a warning", () => {
    const prev: DayResult = {
      day: "2027-01-06",
      outcome: "warning",
      streakAfter: 5,
      shieldsAfter: 0,
    };

    const out = closeDays({
      previousResult: prev,
      debuffActive: false,
      unclosedDays: ["2027-01-07"],
      clearedByDay: { "2027-01-07": true },
    });

    expect(out.results).toEqual([
      {
        day: "2027-01-07",
        outcome: "cleared",
        streakAfter: 6,
        shieldsAfter: 0,
      },
    ]);
  });

  it("does not re-flag newlyDebuffed when debuff was already active on consecutive misses", () => {
    const prev: DayResult = {
      day: "2027-01-07",
      outcome: "debuffed",
      streakAfter: 0,
      shieldsAfter: 0,
    };

    const out = closeDays({
      previousResult: prev,
      debuffActive: true,
      unclosedDays: ["2027-01-08"],
      clearedByDay: { "2027-01-08": false },
    });

    expect(out.results[0]).toEqual({
      day: "2027-01-08",
      outcome: "debuffed",
      streakAfter: 0,
      shieldsAfter: 0,
    });
    expect(out.debuffActive).toBe(true);
    expect(out.newlyDebuffed).toBe(false);
  });
});

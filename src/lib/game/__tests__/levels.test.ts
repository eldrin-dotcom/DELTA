import { describe, expect, it } from "vitest";
import { levelFromTotal, xpToNext } from "@/lib/game/levels";

describe("xpToNext", () => {
  it("computes floor(100 * level^1.4) for positive integer levels", () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(2)).toBe(263);
    expect(xpToNext(3)).toBe(465);
    expect(xpToNext(10)).toBe(2511);
  });

  it("throws a RangeError for levels below 1 or non-integers", () => {
    expect(() => xpToNext(0)).toThrow(RangeError);
    expect(() => xpToNext(-3)).toThrow(RangeError);
    expect(() => xpToNext(1.5)).toThrow(RangeError);
  });
});

describe("levelFromTotal", () => {
  it("starts at level 1 with 0 XP", () => {
    expect(levelFromTotal(0)).toEqual({
      level: 1,
      into: 0,
      next: 100,
      floorXp: 0,
    });
  });

  it("stays at level 1 until reaching 100 XP", () => {
    expect(levelFromTotal(99)).toEqual({
      level: 1,
      into: 99,
      next: 100,
      floorXp: 0,
    });
  });

  it("advances cleanly across exact level thresholds", () => {
    expect(levelFromTotal(100)).toEqual({
      level: 2,
      into: 0,
      next: 263,
      floorXp: 100,
    });
    expect(levelFromTotal(362)).toEqual({
      level: 2,
      into: 262,
      next: 263,
      floorXp: 100,
    });
    expect(levelFromTotal(363)).toEqual({
      level: 3,
      into: 0,
      next: 465,
      floorXp: 363,
    });
  });

  it("clamps negative totals to level 1 floor", () => {
    expect(levelFromTotal(-25)).toEqual({
      level: 1,
      into: 0,
      next: 100,
      floorXp: 0,
    });
  });

  it("lands around level 20 across a 365-day year at ~150 XP/day", () => {
    const yearResult = levelFromTotal(150 * 365);
    expect(yearResult.level).toBeGreaterThanOrEqual(18);
    expect(yearResult.level).toBeLessThanOrEqual(22);
  });
});

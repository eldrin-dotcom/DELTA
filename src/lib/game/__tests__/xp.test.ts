import { describe, expect, it } from "vitest";
import {
  STAT_DAILY_CAP,
  applyStatCap,
  clearBonus,
  findWeakestStat,
  minXp,
  postClearMultiplierBonus,
  weakestStatBonus,
} from "@/lib/game/xp";

describe("minXp", () => {
  it("returns half of full XP floored to an integer", () => {
    expect(minXp(40)).toBe(20);
    expect(minXp(15)).toBe(7);
    expect(minXp(0)).toBe(0);
  });
});

describe("weakestStatBonus", () => {
  it("adds 25% floored when assigned quest belongs to weakest stat", () => {
    expect(weakestStatBonus(40, true)).toBe(10);
    expect(weakestStatBonus(25, true)).toBe(6);
    expect(weakestStatBonus(15, true)).toBe(3);
  });

  it("returns 0 when not weakest stat or base XP is non-positive", () => {
    expect(weakestStatBonus(40, false)).toBe(0);
    expect(weakestStatBonus(0, true)).toBe(0);
  });
});

describe("applyStatCap", () => {
  it("awards full proposed XP when below the daily stat cap", () => {
    expect(STAT_DAILY_CAP).toBe(75);
    expect(applyStatCap(40, 20)).toEqual({ awarded: 40, capped: false });
    expect(applyStatCap(15, 60)).toEqual({ awarded: 15, capped: false });
  });

  it("truncates to remaining headroom and flags capped when crossing 75", () => {
    expect(applyStatCap(25, 60)).toEqual({ awarded: 15, capped: true });
  });

  it("awards 0 and flags capped when stat already hit or exceeded cap", () => {
    expect(applyStatCap(20, 75)).toEqual({ awarded: 0, capped: true });
    expect(applyStatCap(20, 90)).toEqual({ awarded: 0, capped: true });
  });

  it("does not flag capped when proposed XP is 0 or negative", () => {
    expect(applyStatCap(0, 75)).toEqual({ awarded: 0, capped: false });
    expect(applyStatCap(-10, 0)).toEqual({ awarded: 0, capped: false });
  });

  it("respects a custom cap override", () => {
    expect(applyStatCap(30, 30, 50)).toEqual({ awarded: 20, capped: true });
  });
});

describe("clearBonus", () => {
  it("awards 20% of base XP earned so far when no debuff is active", () => {
    expect(clearBonus(120, false)).toBe(24);
    expect(clearBonus(107, false)).toBe(21);
  });

  it("awards 0 when debuffed or no base XP earned", () => {
    expect(clearBonus(120, true)).toBe(0);
    expect(clearBonus(0, false)).toBe(0);
    expect(clearBonus(-5, false)).toBe(0);
  });
});

describe("postClearMultiplierBonus", () => {
  it("awards 20% player bonus on completions after daily clear", () => {
    expect(postClearMultiplierBonus(40, true, false)).toBe(8);
    expect(postClearMultiplierBonus(15, true, false)).toBe(3);
  });

  it("returns 0 before clear, while debuffed, or for 0 XP", () => {
    expect(postClearMultiplierBonus(40, false, false)).toBe(0);
    expect(postClearMultiplierBonus(40, true, true)).toBe(0);
    expect(postClearMultiplierBonus(0, true, false)).toBe(0);
  });
});

describe("findWeakestStat", () => {
  it("returns the stat with the smallest 7-day XP total", () => {
    expect(findWeakestStat({ VIT: 180, AURA: 60, INT: 120, CRAFT: 90 })).toBe("AURA");
    expect(findWeakestStat({ VIT: 50, AURA: 80, INT: 90, CRAFT: 100 })).toBe("VIT");
  });

  it("breaks ties deterministically favoring CRAFT -> AURA -> INT -> VIT", () => {
    expect(findWeakestStat({ VIT: 0, AURA: 0, INT: 0, CRAFT: 0 })).toBe("CRAFT");
    expect(findWeakestStat({ VIT: 10, AURA: 10, INT: 10, CRAFT: 40 })).toBe("AURA");
    expect(findWeakestStat({ VIT: 10, AURA: 40, INT: 10, CRAFT: 40 })).toBe("INT");
  });
});

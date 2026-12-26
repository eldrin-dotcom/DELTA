import { describe, expect, it } from "vitest";
import { canAffordReroll, rerollCost } from "@/lib/game/reroll";

describe("rerollCost", () => {
  it("costs 50% of quest full XP on 1st reroll and doubles each subsequent reroll", () => {
    expect(rerollCost(30, 1)).toBe(15);
    expect(rerollCost(30, 2)).toBe(30);
    expect(rerollCost(30, 3)).toBe(60);
  });

  it("floors fractional costs cleanly", () => {
    expect(rerollCost(15, 1)).toBe(7);
    expect(rerollCost(15, 2)).toBe(15);
  });

  it("throws a RangeError for invalid 1-based reroll index or negative XP", () => {
    expect(() => rerollCost(30, 0)).toThrow(RangeError);
    expect(() => rerollCost(30, -1)).toThrow(RangeError);
    expect(() => rerollCost(30, 1.5)).toThrow(RangeError);
    expect(() => rerollCost(-10, 1)).toThrow(RangeError);
  });
});

describe("canAffordReroll", () => {
  it("blocks reroll when paying would drop player below current level floor", () => {
    expect(canAffordReroll(0, 15)).toBe(false);
    expect(canAffordReroll(14, 15)).toBe(false);
    // Level 2 floor is 100 XP: 100 XP has 0 XP above floor
    expect(canAffordReroll(100, 15)).toBe(false);
    expect(canAffordReroll(114, 15)).toBe(false);
  });

  it("allows reroll when player stays at or above current level floor", () => {
    expect(canAffordReroll(15, 15)).toBe(true);
    expect(canAffordReroll(115, 15)).toBe(true);
    expect(canAffordReroll(140, 15)).toBe(true);
    expect(canAffordReroll(100, 0)).toBe(true);
  });
});

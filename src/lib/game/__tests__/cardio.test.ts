import { describe, expect, it } from "vitest";
import {
  WALK_RUN_FULL_XP_THRESHOLD,
  WALK_RUN_MAX_XP,
  WALK_RUN_MIN_XP,
  calculateWalkRunXp,
  formatPace,
} from "@/lib/game/cardio";

describe("calculateWalkRunXp", () => {
  it("scores a short easy walk with minimum floor and classifies as min", () => {
    const res = calculateWalkRunXp(0.5, 8);
    expect(res.tier).toBe("easy");
    expect(res.xp).toBe(WALK_RUN_MIN_XP);
    expect(res.mode).toBe("min");
  });

  it("scores a 1.2 km / 15 min easy walk cleanly with no pace bonus", () => {
    // 4.8 km/h -> easy (1.0x), floor(1.2*6 + 15*0.25) = floor(7.2 + 3.75) = 10
    const res = calculateWalkRunXp(1.2, 15);
    expect(res.tier).toBe("easy");
    expect(res.xp).toBe(10);
    expect(res.mode).toBe("min");
    expect(res.paceMinPerKm).toBeCloseTo(12.5, 2);
  });

  it("applies +10% brisk walk bonus at >= 5.0 km/h and classifies >= 20 XP as full", () => {
    // 3.0 km in 30 min = 6.0 km/h (brisk, 1.1x) -> floor((18 + 7.5) * 1.1) = 28
    const res = calculateWalkRunXp(3.0, 30);
    expect(res.tier).toBe("brisk");
    expect(res.xp).toBe(28);
    expect(res.xp).toBeGreaterThanOrEqual(WALK_RUN_FULL_XP_THRESHOLD);
    expect(res.mode).toBe("full");
  });

  it("applies +20% run bonus at >= 7.5 km/h", () => {
    // 3.0 km in 24 min = 7.5 km/h (run, 1.2x) -> floor((18 + 6) * 1.2) = 28
    const res = calculateWalkRunXp(3.0, 24);
    expect(res.tier).toBe("run");
    expect(res.xp).toBe(28);
    expect(res.mode).toBe("full");
  });

  it("caps walk/run XP at WALK_RUN_MAX_XP (35) so Train + Walk/Run fits VIT 75 daily cap", () => {
    const res = calculateWalkRunXp(8.0, 45);
    expect(res.tier).toBe("run");
    expect(res.xp).toBe(WALK_RUN_MAX_XP);
    expect(res.mode).toBe("full");
  });

  it("throws RangeError for non-positive, NaN, or absurd inputs", () => {
    expect(() => calculateWalkRunXp(0, 20)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(-1, 20)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(101, 20)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(3, 0)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(3, -5)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(3, 601)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(Number.NaN, 20)).toThrow(RangeError);
    expect(() => calculateWalkRunXp(3, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("formatPace", () => {
  it("formats decimal minutes per km as mm:ss /km", () => {
    expect(formatPace(6)).toBe("6:00 /km");
    expect(formatPace(8.5)).toBe("8:30 /km");
    expect(formatPace(10.0833)).toBe("10:05 /km");
  });

  it("rolls 60 rounded seconds cleanly into the next minute", () => {
    expect(formatPace(5.999)).toBe("6:00 /km");
  });
});

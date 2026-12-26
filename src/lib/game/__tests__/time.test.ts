import { describe, expect, it } from "vitest";
import { addDays, dayKey, diffDays, unclosedDays } from "@/lib/game/time";

describe("dayKey", () => {
  it("converts UTC instants using Asia/Manila (UTC+8) midnight boundaries", () => {
    // 2027-01-01 23:59:59.999 +08:00 === 2027-01-01 15:59:59.999Z
    expect(dayKey(new Date("2027-01-01T15:59:59.999Z"))).toBe("2027-01-01");
    // 2027-01-02 00:00:00.000 +08:00 === 2027-01-01 16:00:00.000Z
    expect(dayKey(new Date("2027-01-01T16:00:00.000Z"))).toBe("2027-01-02");
  });

  it("handles year rollover accurately in Asia/Manila", () => {
    expect(dayKey(new Date("2026-12-31T15:59:59.000Z"))).toBe("2026-12-31");
    expect(dayKey(new Date("2026-12-31T16:00:00.000Z"))).toBe("2027-01-01");
  });
});

describe("addDays and diffDays", () => {
  it("adds and subtracts days across month and leap-year boundaries", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("computes signed integer day differences", () => {
    expect(diffDays("2027-01-01", "2027-01-01")).toBe(0);
    expect(diffDays("2027-01-01", "2027-01-05")).toBe(4);
    expect(diffDays("2027-01-05", "2027-01-01")).toBe(-4);
  });
});

describe("unclosedDays", () => {
  it("returns empty array on first day when nothing has been closed or issued earlier", () => {
    expect(unclosedDays(null, "2027-01-01")).toEqual([]);
    expect(unclosedDays(null, "2027-01-01", "2027-01-01")).toEqual([]);
  });

  it("starts from firstIssuedDay when lastClosedDay is null and earlier days exist", () => {
    expect(unclosedDays(null, "2027-01-03", "2027-01-01")).toEqual([
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("returns all days strictly between lastClosedDay and today", () => {
    expect(unclosedDays("2027-01-01", "2027-01-02")).toEqual([]);
    expect(unclosedDays("2026-12-31", "2027-01-02")).toEqual(["2027-01-01"]);
    expect(unclosedDays("2027-01-01", "2027-01-05")).toEqual([
      "2027-01-02",
      "2027-01-03",
      "2027-01-04",
    ]);
  });

  it("returns empty array if lastClosedDay is today or later", () => {
    expect(unclosedDays("2027-01-05", "2027-01-05")).toEqual([]);
    expect(unclosedDays("2027-01-06", "2027-01-05")).toEqual([]);
  });
});

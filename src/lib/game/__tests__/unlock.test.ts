import { describe, expect, it } from "vitest";
import { SEED_TEMPLATES } from "@/lib/game/seed";
import type { DayResult, QuestTemplate } from "@/lib/game/types";
import { checkAnchorUnlock } from "@/lib/game/unlock";

function makeTemplates(): QuestTemplate[] {
  return SEED_TEMPLATES.map((t, i) => ({
    ...t,
    id: `tpl-${i + 1}`,
    unlockedAt: null,
  }));
}

function makeClearedResults(startDay: number, count: number): DayResult[] {
  return Array.from({ length: count }, (_, idx) => ({
    day: `2027-01-${String(startDay + idx).padStart(2, "0")}`,
    outcome: "cleared",
    streakAfter: idx + 1,
    shieldsAfter: 0,
  }));
}

describe("checkAnchorUnlock", () => {
  it("does not unlock before 10 cleared days within the 14-day window", () => {
    const templates = makeTemplates();
    const results = makeClearedResults(1, 9);
    expect(checkAnchorUnlock(templates, results, "2027-01-10")).toBeNull();
  });

  it("unlocks Evening Posture Reset first once 10 of the last 14 days are cleared", () => {
    const templates = makeTemplates();
    const results: DayResult[] = [
      ...makeClearedResults(1, 5),
      { day: "2027-01-06", outcome: "warning", streakAfter: 5, shieldsAfter: 0 },
      ...makeClearedResults(7, 5),
    ];

    const unlocked = checkAnchorUnlock(templates, results, "2027-01-12");
    expect(unlocked?.slug).toBe("evening-posture-reset");
  });

  it("unlocks Protein Target second, then Sleep 7h+ third, counting only clears since last unlock", () => {
    const templates = makeTemplates();
    const posture = templates.find((t) => t.slug === "evening-posture-reset")!;
    posture.kind = "anchor";
    posture.unlockedAt = "2027-01-11";

    // Clears before Jan 11 must not count toward the second unlock
    const beforeOnly = makeClearedResults(1, 10);
    expect(checkAnchorUnlock(templates, beforeOnly, "2027-01-11")).toBeNull();
    expect(checkAnchorUnlock(templates, beforeOnly, "2027-01-12")).toBeNull();

    // 10 clears from Jan 11..20 unlocks Protein Target on Jan 21
    const secondWindow = [...beforeOnly, ...makeClearedResults(11, 10)];
    const second = checkAnchorUnlock(templates, secondWindow, "2027-01-21");
    expect(second?.slug).toBe("protein-target");

    // Promote Protein Target and verify Sleep 7h+ unlocks next
    const protein = templates.find((t) => t.slug === "protein-target")!;
    protein.kind = "anchor";
    protein.unlockedAt = "2027-01-21";

    const thirdWindow = [
      ...secondWindow,
      ...Array.from({ length: 10 }, (_, idx) => ({
        day: `2027-01-${String(21 + idx).padStart(2, "0")}`,
        outcome: "cleared" as const,
        streakAfter: 21 + idx,
        shieldsAfter: 2,
      })),
    ];
    const third = checkAnchorUnlock(templates, thirdWindow, "2027-01-31");
    expect(third?.slug).toBe("sleep-target");
  });

  it("ignores cleared days older than 14 days before today", () => {
    const templates = makeTemplates();
    // 5 clears Jan 1..5 (outside 14-day window of Jan 25) + 6 clears Jan 15..20 = only 6 in window
    const results = [...makeClearedResults(1, 5), ...makeClearedResults(15, 6)];
    expect(checkAnchorUnlock(templates, results, "2027-01-25")).toBeNull();
  });

  it("returns null once all unlockable anchors have been unlocked", () => {
    const templates = makeTemplates().map((t) =>
      t.unlockOrder !== null ? { ...t, kind: "anchor" as const, unlockedAt: "2027-01-11" } : t,
    );
    const results = makeClearedResults(11, 12);
    expect(checkAnchorUnlock(templates, results, "2027-01-25")).toBeNull();
  });
});

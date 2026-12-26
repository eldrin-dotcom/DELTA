import { describe, expect, it } from "vitest";
import { issueDay, pickReplacement } from "@/lib/game/picker";
import { SEED_TEMPLATES } from "@/lib/game/seed";
import type { QuestTemplate } from "@/lib/game/types";

function makeTemplates(): QuestTemplate[] {
  return SEED_TEMPLATES.map((t) => ({
    ...t,
    id: `tpl-${t.slug}`,
    unlockedAt: null,
  }));
}

describe("issueDay", () => {
  it("issues 4 starting Anchors (including Train and Walk/Run) + 2 Assigned on a training slot", () => {
    const templates = makeTemplates();
    const issued = issueDay({
      day: "2027-01-01",
      trainSlotIndex: 0, // D1
      assignedCount: 2,
      weakestStat: "CRAFT",
      templates,
      lastCompletedByTemplate: {},
    });

    const anchors = issued.filter((i) => i.slot === "anchor");
    const assigned = issued.filter((i) => i.slot === "assigned");

    expect(anchors.map((a) => a.templateId).sort()).toEqual([
      "tpl-am-face-routine",
      "tpl-study-block",
      "tpl-train-split",
      "tpl-walk-run",
    ]);
    expect(assigned).toHaveLength(2);
  });

  it("swaps Train for Active Recovery on REST slots while keeping Walk/Run", () => {
    const templates = makeTemplates();
    const issued = issueDay({
      day: "2027-01-03",
      trainSlotIndex: 2, // REST
      assignedCount: 2,
      weakestStat: "AURA",
      templates,
      lastCompletedByTemplate: {},
    });

    const anchorIds = issued.filter((i) => i.slot === "anchor").map((i) => i.templateId);
    expect(anchorIds).toContain("tpl-active-recovery");
    expect(anchorIds).toContain("tpl-walk-run");
    expect(anchorIds).not.toContain("tpl-train-split");
  });

  it("prioritizes cadence-overdue quests (+5) over due (+3), weakest stat (+2), and penalizes yesterday (-2)", () => {
    const templates = makeTemplates();
    // Shave cadence is 2 days: completed 3 days ago -> +5 overdue
    // Craft demo cadence is 7 days: completed 1 day ago -> skipped (< 7 days)
    // Craft ship (daily, weakestStat CRAFT -> +2), not completed yesterday -> score +2
    // Hydration completed yesterday -> -2
    const issued = issueDay({
      day: "2027-01-10",
      trainSlotIndex: 0,
      assignedCount: 2,
      weakestStat: "CRAFT",
      templates,
      lastCompletedByTemplate: {
        "tpl-clean-shave": "2027-01-07", // 3 days ago -> +5
        "tpl-craft-demo": "2027-01-09", // 1 day ago (<7) -> excluded
        "tpl-hydration": "2027-01-09", // yesterday -> -2
      },
    });

    const assignedIds = issued.filter((i) => i.slot === "assigned").map((i) => i.templateId);
    expect(assignedIds).toEqual(["tpl-clean-shave", "tpl-craft-ship"]);
  });

  it("awards +3 when a cadence quest is exactly due and excludes it before cadence elapses", () => {
    const templates = makeTemplates();
    // On Jan 09 (1 day after Jan 08): clean-shave is NOT eligible
    const dayAfter = issueDay({
      day: "2027-01-09",
      trainSlotIndex: 0,
      assignedCount: 3,
      weakestStat: "AURA",
      templates,
      lastCompletedByTemplate: {
        "tpl-clean-shave": "2027-01-08",
        "tpl-craft-demo": "2027-01-08",
      },
    });
    expect(dayAfter.map((i) => i.templateId)).not.toContain("tpl-clean-shave");

    // On Jan 10 (2 days after Jan 08): clean-shave is due (+3) + weakestStat AURA (+2) = +5
    const dueDay = issueDay({
      day: "2027-01-10",
      trainSlotIndex: 0,
      assignedCount: 1,
      weakestStat: "AURA",
      templates,
      lastCompletedByTemplate: {
        "tpl-clean-shave": "2027-01-08",
        "tpl-craft-demo": "2027-01-08",
      },
    });
    const assigned = dueDay.filter((i) => i.slot === "assigned");
    expect(assigned[0]?.templateId).toBe("tpl-clean-shave");
  });

  it("is strictly deterministic across repeated runs for the same day and inputs", () => {
    const templates = makeTemplates();
    const input = {
      day: "2027-01-15",
      trainSlotIndex: 1,
      assignedCount: 2,
      weakestStat: "INT" as const,
      templates,
      lastCompletedByTemplate: {
        "tpl-clean-shave": "2027-01-14",
        "tpl-craft-demo": "2027-01-14",
      },
    };

    const first = issueDay(input);
    const second = issueDay(input);
    expect(first).toEqual(second);
  });

  it("clamps assignedCount into 1..3 and skips inactive templates", () => {
    const templates = makeTemplates().map((t) =>
      t.slug === "hydration" ? { ...t, active: false } : t,
    );

    const low = issueDay({
      day: "2027-01-02",
      trainSlotIndex: 0,
      assignedCount: 0,
      weakestStat: "VIT",
      templates,
      lastCompletedByTemplate: {},
    });
    expect(low.filter((i) => i.slot === "assigned")).toHaveLength(1);

    const high = issueDay({
      day: "2027-01-02",
      trainSlotIndex: 0,
      assignedCount: 9,
      weakestStat: "VIT",
      templates,
      lastCompletedByTemplate: {},
    });
    expect(high.filter((i) => i.slot === "assigned")).toHaveLength(3);
    expect(high.map((i) => i.templateId)).not.toContain("tpl-hydration");
  });
});

describe("pickReplacement", () => {
  it("picks the next highest-scoring eligible pool quest excluding already-issued IDs", () => {
    const templates = makeTemplates();
    const replacement = pickReplacement({
      day: "2027-01-10",
      weakestStat: "CRAFT",
      templates,
      lastCompletedByTemplate: {
        "tpl-clean-shave": "2027-01-07",
        "tpl-craft-demo": "2027-01-09",
      },
      excludeTemplateIds: ["tpl-clean-shave", "tpl-craft-ship"],
    });

    expect(replacement).not.toBeNull();
    expect(["tpl-clean-shave", "tpl-craft-ship", "tpl-craft-demo"]).not.toContain(
      replacement?.id,
    );
  });

  it("returns null when all eligible pool quests are excluded", () => {
    const templates = makeTemplates();
    const allIds = templates.map((t) => t.id);
    const replacement = pickReplacement({
      day: "2027-01-10",
      weakestStat: "CRAFT",
      templates,
      lastCompletedByTemplate: {},
      excludeTemplateIds: allIds,
    });
    expect(replacement).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { ensureToday } from "@/server/ensure-today";
import {
  completeQuest,
  completeWalkRunQuest,
  getOverviewData,
  rerollAssignedQuest,
  takeExtraQuest,
  undoQuest,
} from "@/server/game-service";
import { InMemoryGameRepo } from "@/server/__tests__/in-memory-repo";

const DAY1 = new Date("2027-01-01T01:00:00Z");

describe("game-service: complete, undo, caps, clear bonus, extras, rerolls, redemption", () => {
  it("completes Full and Min quests, updates overview XP, and supports Undo", async () => {
    const repo = new InMemoryGameRepo();
    const init = await ensureToday(repo, DAY1);
    const trainTpl = init.templates.find((t) => t.slug === "train-split")!;
    const walkTpl = init.templates.find((t) => t.slug === "walk-run")!;
    const trainIssue = init.todayIssues.find((i) => i.templateId === trainTpl.id)!;
    const walkIssue = init.todayIssues.find((i) => i.templateId === walkTpl.id)!;

    const fullRes = await completeQuest(repo, trainIssue.id, "full", DAY1);
    expect(fullRes.ok).toBe(true);
    expect(fullRes.toast?.title).toContain("+40 VIT");

    const minRes = await completeQuest(repo, walkIssue.id, "min", DAY1);
    expect(minRes.ok).toBe(true);
    expect(minRes.toast?.title).toContain("+10 VIT");

    const overviewBeforeUndo = await getOverviewData(repo, DAY1);
    expect(overviewBeforeUndo.totalPlayerXp).toBe(50);
    expect(overviewBeforeUndo.statTotals.VIT).toBe(50);

    const undoRes = await undoQuest(repo, walkIssue.id, DAY1);
    expect(undoRes.ok).toBe(true);

    const overviewAfterUndo = await getOverviewData(repo, DAY1);
    expect(overviewAfterUndo.totalPlayerXp).toBe(40);
    expect(overviewAfterUndo.statTotals.VIT).toBe(40);
  });

  it("enforces the 75 XP daily stat cap and logs a capped event once saturated", async () => {
    const repo = new InMemoryGameRepo();
    const init = await ensureToday(repo, DAY1);
    const bySlug = (slug: string) => init.templates.find((t) => t.slug === slug)!;

    // Complete Train (40) + Walk/Run (20) = 60 VIT
    const trainIssue = init.todayIssues.find((i) => i.templateId === bySlug("train-split").id)!;
    const walkIssue = init.todayIssues.find((i) => i.templateId === bySlug("walk-run").id)!;
    await completeQuest(repo, trainIssue.id, "full", DAY1);
    await completeQuest(repo, walkIssue.id, "full", DAY1);

    // Take Protein (25) as extra -> only 15 awarded to reach 75 cap
    const proteinTpl = bySlug("protein-target");
    if (!init.todayIssues.some((i) => i.templateId === proteinTpl.id)) {
      await takeExtraQuest(repo, proteinTpl.id, DAY1);
    }
    const proteinIssue = repo.issues.find(
      (i) => i.day === "2027-01-01" && i.templateId === proteinTpl.id,
    )!;
    const partialCap = await completeQuest(repo, proteinIssue.id, "full", DAY1);
    expect(partialCap.ok).toBe(true);
    expect(partialCap.toast?.title).toContain("+15 VIT");
    expect(partialCap.toast?.detail).toContain("capped");

    // Take Hydration (15) as extra -> 0 awarded, recorded with reason 'capped'
    const hydrationTpl = bySlug("hydration");
    if (!repo.issues.some((i) => i.day === "2027-01-01" && i.templateId === hydrationTpl.id)) {
      await takeExtraQuest(repo, hydrationTpl.id, DAY1);
    }
    const hydrationIssue = repo.issues.find(
      (i) => i.day === "2027-01-01" && i.templateId === hydrationTpl.id,
    )!;
    const zeroCap = await completeQuest(repo, hydrationIssue.id, "full", DAY1);
    expect(zeroCap.ok).toBe(true);
    expect(zeroCap.toast?.title).toContain("VIT capped");
    expect(repo.xpEvents.some((e) => e.reason === "capped" && e.amount === 0)).toBe(true);

    const overview = await getOverviewData(repo, DAY1);
    expect(overview.statTotals.VIT).toBe(75);
  });

  it("awards a one-time 20% clear bonus when all Anchors+Assigned finish, applies 1.2x to Extras after, and reverses clear bonus on Undo", async () => {
    const repo = new InMemoryGameRepo();
    const init = await ensureToday(repo, DAY1);

    const levelUps: Array<{ from: number; to: number }> = [];
    let clearResult = null;
    for (const issue of init.todayIssues) {
      clearResult = await completeQuest(repo, issue.id, "full", DAY1);
      if (clearResult.levelUp) {
        levelUps.push(clearResult.levelUp);
      }
    }

    expect(clearResult?.ok).toBe(true);
    expect(levelUps).toEqual([{ from: 1, to: 2 }]);

    const clearBonusEvents = repo.xpEvents.filter((e) => e.reason === "clear_bonus");
    expect(clearBonusEvents).toHaveLength(1);
    expect(clearBonusEvents[0]!.amount).toBeGreaterThan(0);

    const overviewCleared = await getOverviewData(repo, DAY1);
    expect(overviewCleared.dayClearedToday).toBe(true);
    expect(overviewCleared.multiplierActive).toBe(true);
    expect(overviewCleared.streak).toBe(1);

    // Take an Extra after clear -> earns 20% multiplier bonus
    const nonIssuedPool = init.templates.find(
      (t) =>
        t.kind === "pool" &&
        t.stat === "INT" &&
        !init.todayIssues.some((i) => i.templateId === t.id),
    )!;
    await takeExtraQuest(repo, nonIssuedPool.id, DAY1);
    const extraIssue = repo.issues.find((i) => i.templateId === nonIssuedPool.id)!;
    await completeQuest(repo, extraIssue.id, "full", DAY1);
    expect(repo.xpEvents.some((e) => e.reason === "multiplier" && e.amount > 0)).toBe(true);

    // Undo one Anchor -> day un-clears and clear bonus is reversed
    const anchor = init.todayIssues.find((i) => i.slot === "anchor")!;
    await undoQuest(repo, anchor.id, DAY1);

    const overviewAfterUndo = await getOverviewData(repo, DAY1);
    expect(overviewAfterUndo.dayClearedToday).toBe(false);
    const netClearBonus = repo.xpEvents
      .filter((e) => e.reason === "clear_bonus" || (e.reason === "undo" && e.issueId === null))
      .reduce((acc, e) => acc + e.amount, 0);
    expect(netClearBonus).toBe(0);
  });

  it("blocks reroll at level floor, charges 50% then 100% on consecutive rerolls, and blocks rerolling Anchors", async () => {
    const repo = new InMemoryGameRepo();
    const init = await ensureToday(repo, DAY1);
    const anchor = init.todayIssues.find((i) => i.slot === "anchor")!;
    const assigned = init.todayIssues.find((i) => i.slot === "assigned")!;

    // Cannot reroll Anchor
    const anchorAttempt = await rerollAssignedQuest(repo, anchor.id, DAY1);
    expect(anchorAttempt.ok).toBe(false);

    // At 0 XP (level 1 floor), cannot afford reroll
    const brokeAttempt = await rerollAssignedQuest(repo, assigned.id, DAY1);
    expect(brokeAttempt.ok).toBe(false);
    expect(brokeAttempt.message).toContain("Insufficient XP");

    // Seed 80 XP (still level 1, floor 0 -> 80 XP headroom)
    await repo.insertXpEvents([
      { day: "2027-01-01", stat: "INT", amount: 80, reason: "quest_full", issueId: null },
    ]);

    const firstTpl = init.templates.find((t) => t.id === assigned.templateId)!;
    const expectedFirstCost = Math.floor(0.5 * firstTpl.xpFull);
    const firstReroll = await rerollAssignedQuest(repo, assigned.id, DAY1);
    expect(firstReroll.ok).toBe(true);
    expect(firstReroll.cost).toBe(expectedFirstCost);

    // Second reroll costs 100% of the newly assigned quest's full XP
    const secondTplId = repo.issues.find((i) => i.id === assigned.id)!.templateId;
    const secondTpl = init.templates.find((t) => t.id === secondTplId)!;
    const expectedSecondCost = secondTpl.xpFull;
    const secondReroll = await rerollAssignedQuest(repo, assigned.id, DAY1);
    expect(secondReroll.ok).toBe(true);
    expect(secondReroll.cost).toBe(expectedSecondCost);
  });

  it("suppresses Clear Bonus during Debuff and clears Debuff when Redemption Quest completes", async () => {
    const repo = new InMemoryGameRepo();
    await ensureToday(repo, new Date("2027-01-01T01:00:00Z"));
    // Skip Day 1 & Day 2 -> Day 3 opens with Debuff + Redemption Quest
    const day3Date = new Date("2027-01-03T01:00:00Z");
    const day3 = await ensureToday(repo, day3Date);
    expect(day3.state.debuffActive).toBe(true);

    // Complete all Anchors + Assigned while Debuffed -> no clear bonus
    const core = day3.todayIssues.filter(
      (i) => i.slot === "anchor" || i.slot === "assigned",
    );
    for (const issue of core) {
      await completeQuest(repo, issue.id, "full", day3Date);
    }
    expect(repo.xpEvents.filter((e) => e.reason === "clear_bonus")).toHaveLength(0);

    // Complete Redemption -> Debuff clears immediately
    const redemption = day3.todayIssues.find((i) => i.slot === "redemption")!;
    const redeemRes = await completeQuest(repo, redemption.id, "full", day3Date);
    expect(redeemRes.ok).toBe(true);
    expect(redeemRes.toast?.title).toContain("DEBUFF CLEARED");

    const overview = await getOverviewData(repo, day3Date);
    expect(overview.state.debuffActive).toBe(false);
    expect(overview.multiplierActive).toBe(true);

    // Undoing Redemption restores Debuff
    await undoQuest(repo, redemption.id, day3Date);
    const overviewUndone = await getOverviewData(repo, day3Date);
    expect(overviewUndone.state.debuffActive).toBe(true);
  });

  it("logs Walk/Run distance (km) and time (min), awards calculated VIT XP, saves metadata, and supports Undo", async () => {
    const repo = new InMemoryGameRepo();
    const init = await ensureToday(repo, DAY1);
    const walkTpl = init.templates.find((t) => t.slug === "walk-run")!;
    const walkIssue = init.todayIssues.find((i) => i.templateId === walkTpl.id)!;

    // 3.0 km in 30 min -> brisk walk (+10%) -> 28 VIT XP, status "full"
    const res = await completeWalkRunQuest(repo, walkIssue.id, 3.0, 30, DAY1);
    expect(res.ok).toBe(true);
    expect(res.toast?.title).toContain("+28 VIT");

    const after = await getOverviewData(repo, DAY1);
    expect(after.statTotals.VIT).toBe(28);
    const saved = after.todayIssues.find((i) => i.id === walkIssue.id)!;
    expect(saved.status).toBe("full");
    expect(saved.metadata).toMatchObject({
      distanceKm: 3.0,
      durationMin: 30,
      tier: "brisk",
      calculatedXp: 28,
    });

    // Undo reverses exact 28 VIT XP and clears metadata
    await undoQuest(repo, walkIssue.id, DAY1);
    const undone = await getOverviewData(repo, DAY1);
    expect(undone.statTotals.VIT).toBe(0);
    expect(undone.todayIssues.find((i) => i.id === walkIssue.id)?.metadata).toBeNull();
  });
});

import { calculateWalkRunXp, formatPace } from "@/lib/game/cardio";
import { isDayCleared } from "@/lib/game/day-close";
import { levelFromTotal, type LevelProgress } from "@/lib/game/levels";
import { pickReplacement } from "@/lib/game/picker";
import { canAffordReroll, rerollCost } from "@/lib/game/reroll";
import { WALK_RUN_TEMPLATE_SLUG } from "@/lib/game/seed";
import {
  STAT_KEYS,
  type DailyIssue,
  type DayKey,
  type DayResult,
  type PlayerState,
  type QuestTemplate,
  type StatKey,
  type WalkRunMetadata,
  type XpEvent,
} from "@/lib/game/types";
import {
  applyStatCap,
  clearBonus,
  minXp,
  postClearMultiplierBonus,
  weakestStatBonus,
} from "@/lib/game/xp";
import { buildLastCompletedMap, ensureToday } from "@/server/ensure-today";
import type { GameRepo } from "@/server/repo";

export interface ToastPayload {
  title: string;
  detail?: string;
  variant: "accent" | "success" | "warning" | "neutral";
}

export interface LevelUpPayload {
  from: number;
  to: number;
}

export interface ActionResult {
  ok: boolean;
  message?: string;
  toast?: ToastPayload;
  levelUp?: LevelUpPayload | null;
  cost?: number;
}

export interface OverviewData {
  today: DayKey;
  state: PlayerState;
  templates: QuestTemplate[];
  todayIssues: DailyIssue[];
  latestDayResult: DayResult | null;
  weakestStat: StatKey;
  newlyUnlockedTemplate: QuestTemplate | null;
  totalPlayerXp: number;
  playerLevel: LevelProgress;
  statTotals: Record<StatKey, number>;
  statLevels: Record<StatKey, LevelProgress>;
  statTodayXp: Record<StatKey, number>;
  rerollsToday: number;
  dayClearedToday: boolean;
  multiplierActive: boolean;
  warningActive: boolean;
  streak: number;
  shields: number;
}

function sumPlayerXp(events: readonly XpEvent[]): number {
  return Math.max(
    0,
    events.reduce((sum, event) => sum + event.amount, 0),
  );
}

function sumStatXp(events: readonly XpEvent[]): Record<StatKey, number> {
  const totals: Record<StatKey, number> = { VIT: 0, AURA: 0, INT: 0, CRAFT: 0 };
  for (const event of events) {
    if (event.stat !== null) {
      totals[event.stat] += event.amount;
    }
  }
  for (const stat of STAT_KEYS) {
    totals[stat] = Math.max(0, totals[stat]);
  }
  return totals;
}

export async function getOverviewData(
  repo: GameRepo,
  now: Date = new Date(),
): Promise<OverviewData> {
  const ensured = await ensureToday(repo, now, { includeAllXpEvents: true });
  const allEvents = ensured.allXpEvents ?? (await repo.listXpEvents());
  const todayEvents = allEvents.filter((e) => e.day === ensured.today);

  const totalPlayerXp = sumPlayerXp(allEvents);
  const playerLevel = levelFromTotal(totalPlayerXp);
  const statTotals = sumStatXp(allEvents);
  const statTodayXp = sumStatXp(todayEvents);
  const statLevels: Record<StatKey, LevelProgress> = {
    VIT: levelFromTotal(statTotals.VIT),
    AURA: levelFromTotal(statTotals.AURA),
    INT: levelFromTotal(statTotals.INT),
    CRAFT: levelFromTotal(statTotals.CRAFT),
  };

  const rerollsToday = todayEvents.filter((e) => e.reason === "reroll_cost").length;
  const dayClearedToday = isDayCleared(ensured.todayIssues);
  const multiplierActive = dayClearedToday && !ensured.state.debuffActive;
  const warningActive =
    !ensured.state.debuffActive &&
    ensured.latestDayResult?.outcome === "warning" &&
    !dayClearedToday;

  const baseStreak = ensured.latestDayResult?.streakAfter ?? 0;
  const streak = baseStreak + (dayClearedToday ? 1 : 0);
  const shields = ensured.latestDayResult?.shieldsAfter ?? 0;

  return {
    ...ensured,
    totalPlayerXp,
    playerLevel,
    statTotals,
    statLevels,
    statTodayXp,
    rerollsToday,
    dayClearedToday,
    multiplierActive,
    warningActive,
    streak,
    shields,
  };
}

export async function completeQuest(
  repo: GameRepo,
  issueId: string,
  mode: "full" | "min",
  now: Date = new Date(),
): Promise<ActionResult> {
  const ensured = await ensureToday(repo, now, { includeAllXpEvents: true });
  const issue = ensured.todayIssues.find((i) => i.id === issueId);

  if (!issue) {
    return { ok: false, message: "Quest not found for today." };
  }
  if (issue.status !== "pending") {
    return { ok: false, message: "Quest is already completed." };
  }

  const template = ensured.templates.find((t) => t.id === issue.templateId);
  if (!template) {
    return { ok: false, message: "Quest template not found." };
  }
  if (mode === "min" && template.minDesc === null) {
    return { ok: false, message: "This quest requires full completion." };
  }

  if (issue.slot === "redemption") {
    await repo.updateIssueStatus(issue.id, "full", now.toISOString());
    await repo.upsertPlayerState({ ...ensured.state, debuffActive: false });
    return {
      ok: true,
      toast: {
        title: "DEBUFF CLEARED",
        detail: "1.2× Clear Bonus restored",
        variant: "success",
      },
      levelUp: null,
    };
  }

  const allEventsBefore = ensured.allXpEvents ?? (await repo.listXpEvents());
  const totalBefore = sumPlayerXp(allEventsBefore);
  const levelBefore = levelFromTotal(totalBefore).level;
  const todayEvents = allEventsBefore.filter((e) => e.day === ensured.today);
  const wasClearedBefore = isDayCleared(ensured.todayIssues);

  const rawBase = mode === "full" ? template.xpFull : minXp(template.xpFull);
  const isWeakestAssigned =
    issue.slot === "assigned" && template.stat === ensured.weakestStat;
  const proposedStatXp = rawBase + weakestStatBonus(rawBase, isWeakestAssigned);

  const statTodayBefore =
    template.stat !== null
      ? todayEvents
          .filter((e) => e.stat === template.stat)
          .reduce((sum, e) => sum + e.amount, 0)
      : 0;

  const { awarded, capped } = applyStatCap(proposedStatXp, statTodayBefore);
  const newEvents: Omit<XpEvent, "id">[] = [];

  if (template.stat !== null) {
    if (awarded > 0) {
      newEvents.push({
        day: ensured.today,
        stat: template.stat,
        amount: awarded,
        reason: mode === "full" ? "quest_full" : "quest_min",
        issueId: issue.id,
      });
    } else if (proposedStatXp > 0 && capped) {
      newEvents.push({
        day: ensured.today,
        stat: template.stat,
        amount: 0,
        reason: "capped",
        issueId: issue.id,
      });
    }
  }

  await repo.updateIssueStatus(issue.id, mode, now.toISOString());

  const updatedIssues = ensured.todayIssues.map((item) =>
    item.id === issue.id ? { ...item, status: mode } : item,
  );
  const isClearedNow = isDayCleared(updatedIssues);

  let bonusAdded = 0;
  let clearTriggered = false;

  if (!wasClearedBefore && isClearedNow) {
    const baseXpToday =
      todayEvents
        .filter((e) => e.stat !== null)
        .reduce((sum, e) => sum + e.amount, 0) + awarded;
    bonusAdded = clearBonus(baseXpToday, ensured.state.debuffActive);
    if (bonusAdded > 0) {
      newEvents.push({
        day: ensured.today,
        stat: null,
        amount: bonusAdded,
        reason: "clear_bonus",
        issueId: null,
      });
    }
    clearTriggered = true;
  } else if (wasClearedBefore && isClearedNow) {
    bonusAdded = postClearMultiplierBonus(awarded, true, ensured.state.debuffActive);
    if (bonusAdded > 0) {
      newEvents.push({
        day: ensured.today,
        stat: null,
        amount: bonusAdded,
        reason: "multiplier",
        issueId: issue.id,
      });
    }
  }

  await repo.insertXpEvents(newEvents);

  const deltaXp = newEvents.reduce((sum, e) => sum + e.amount, 0);
  const levelAfter = levelFromTotal(totalBefore + deltaXp).level;
  const levelUp: LevelUpPayload | null =
    levelAfter > levelBefore ? { from: levelBefore, to: levelAfter } : null;

  const statLabel = template.stat ?? "XP";
  let toastTitle: string;
  const detailParts: string[] = [];

  if (awarded === 0 && capped) {
    toastTitle = `${statLabel} capped for today`;
  } else {
    toastTitle = `+${awarded} ${statLabel}`;
    if (capped) {
      detailParts.push(`${statLabel} capped for today`);
    }
  }

  if (clearTriggered) {
    if (bonusAdded > 0) {
      detailParts.push(`Daily Clear +${bonusAdded} XP · 1.2× active`);
    } else if (ensured.state.debuffActive) {
      detailParts.push("Daily Clear (bonus locked by Debuff)");
    }
  } else if (bonusAdded > 0) {
    detailParts.push(`+${bonusAdded} XP (1.2×)`);
  }

  return {
    ok: true,
    toast: {
      title: toastTitle,
      detail: detailParts.length > 0 ? detailParts.join(" · ") : undefined,
      variant: clearTriggered ? "success" : capped && awarded === 0 ? "warning" : "accent",
    },
    levelUp,
  };
}

export async function completeWalkRunQuest(
  repo: GameRepo,
  issueId: string,
  distanceKm: number,
  durationMin: number,
  now: Date = new Date(),
): Promise<ActionResult> {
  let score;
  try {
    score = calculateWalkRunXp(distanceKm, durationMin);
  } catch {
    return {
      ok: false,
      message: "Enter a valid distance (0.1–100 km) and time (1–600 min).",
    };
  }

  const ensured = await ensureToday(repo, now, { includeAllXpEvents: true });
  const issue = ensured.todayIssues.find((i) => i.id === issueId);
  if (!issue) {
    return { ok: false, message: "Quest not found for today." };
  }
  if (issue.status !== "pending") {
    return { ok: false, message: "Quest is already completed." };
  }

  const template = ensured.templates.find((t) => t.id === issue.templateId);
  if (!template || template.slug !== WALK_RUN_TEMPLATE_SLUG) {
    return { ok: false, message: "Not a Walk / Run quest." };
  }

  const allEventsBefore = ensured.allXpEvents ?? (await repo.listXpEvents());
  const totalBefore = sumPlayerXp(allEventsBefore);
  const levelBefore = levelFromTotal(totalBefore).level;
  const todayEvents = allEventsBefore.filter((e) => e.day === ensured.today);
  const wasClearedBefore = isDayCleared(ensured.todayIssues);

  const statTodayBefore = todayEvents
    .filter((e) => e.stat === "VIT")
    .reduce((sum, e) => sum + e.amount, 0);

  const { awarded, capped } = applyStatCap(score.xp, statTodayBefore);
  const newEvents: Omit<XpEvent, "id">[] = [];

  if (awarded > 0) {
    newEvents.push({
      day: ensured.today,
      stat: "VIT",
      amount: awarded,
      reason: score.mode === "full" ? "quest_full" : "quest_min",
      issueId: issue.id,
    });
  } else if (capped) {
    newEvents.push({
      day: ensured.today,
      stat: "VIT",
      amount: 0,
      reason: "capped",
      issueId: issue.id,
    });
  }

  const metadata: WalkRunMetadata = {
    distanceKm: score.distanceKm,
    durationMin: score.durationMin,
    paceMinPerKm: score.paceMinPerKm,
    tier: score.tier,
    calculatedXp: score.xp,
  };

  await repo.updateIssueStatus(issue.id, score.mode, now.toISOString(), metadata);

  const updatedIssues = ensured.todayIssues.map((item) =>
    item.id === issue.id ? { ...item, status: score.mode, metadata } : item,
  );
  const isClearedNow = isDayCleared(updatedIssues);

  let bonusAdded = 0;
  let clearTriggered = false;

  if (!wasClearedBefore && isClearedNow) {
    const baseXpToday =
      todayEvents
        .filter((e) => e.stat !== null)
        .reduce((sum, e) => sum + e.amount, 0) + awarded;
    bonusAdded = clearBonus(baseXpToday, ensured.state.debuffActive);
    if (bonusAdded > 0) {
      newEvents.push({
        day: ensured.today,
        stat: null,
        amount: bonusAdded,
        reason: "clear_bonus",
        issueId: null,
      });
    }
    clearTriggered = true;
  } else if (wasClearedBefore && isClearedNow) {
    bonusAdded = postClearMultiplierBonus(awarded, true, ensured.state.debuffActive);
    if (bonusAdded > 0) {
      newEvents.push({
        day: ensured.today,
        stat: null,
        amount: bonusAdded,
        reason: "multiplier",
        issueId: issue.id,
      });
    }
  }

  await repo.insertXpEvents(newEvents);

  const deltaXp = newEvents.reduce((sum, e) => sum + e.amount, 0);
  const levelAfter = levelFromTotal(totalBefore + deltaXp).level;
  const levelUp: LevelUpPayload | null =
    levelAfter > levelBefore ? { from: levelBefore, to: levelAfter } : null;

  const summary = `${score.distanceKm} km · ${score.durationMin} min (${formatPace(score.paceMinPerKm)})`;
  const detailParts = [summary];
  if (capped && awarded > 0) detailParts.push("VIT capped for today");
  if (clearTriggered) {
    if (bonusAdded > 0) detailParts.push(`Daily Clear +${bonusAdded} XP · 1.2× active`);
    else if (ensured.state.debuffActive) detailParts.push("Daily Clear (bonus locked by Debuff)");
  } else if (bonusAdded > 0) {
    detailParts.push(`+${bonusAdded} XP (1.2×)`);
  }

  return {
    ok: true,
    toast: {
      title: awarded === 0 && capped ? "VIT capped for today" : `+${awarded} VIT`,
      detail: detailParts.join(" · "),
      variant: clearTriggered ? "success" : capped && awarded === 0 ? "warning" : "accent",
    },
    levelUp,
  };
}

export async function undoQuest(
  repo: GameRepo,
  issueId: string,
  now: Date = new Date(),
): Promise<ActionResult> {
  const ensured = await ensureToday(repo, now);
  const issue = ensured.todayIssues.find((i) => i.id === issueId);

  if (!issue || issue.status === "pending") {
    return { ok: false, message: "Quest is not completed." };
  }

  if (issue.slot === "redemption") {
    await repo.updateIssueStatus(issue.id, "pending", null, null);
    await repo.upsertPlayerState({ ...ensured.state, debuffActive: true });
    return {
      ok: true,
      toast: {
        title: "UNDO",
        detail: "Redemption reset · Debuff active",
        variant: "neutral",
      },
      levelUp: null,
    };
  }

  const todayEvents = await repo.listXpEventsByDay(ensured.today);
  const wasClearedBefore = isDayCleared(ensured.todayIssues);

  await repo.updateIssueStatus(issue.id, "pending", null, null);

  const updatedIssues = ensured.todayIssues.map((item) =>
    item.id === issue.id ? { ...item, status: "pending" as const } : item,
  );
  const isClearedAfter = isDayCleared(updatedIssues);

  // Reverse net XP tied to this issue (grouped by stat / null)
  const netByStat = new Map<StatKey | null, number>();
  for (const event of todayEvents) {
    if (event.issueId === issue.id) {
      netByStat.set(event.stat, (netByStat.get(event.stat) ?? 0) + event.amount);
    }
  }

  const undoEvents: Omit<XpEvent, "id">[] = [];
  let totalReversed = 0;

  for (const [stat, net] of netByStat.entries()) {
    if (net !== 0) {
      undoEvents.push({
        day: ensured.today,
        stat,
        amount: -net,
        reason: "undo",
        issueId: issue.id,
      });
      totalReversed += net;
    }
  }

  // If undoing un-cleared the day, reverse net day-level clear_bonus
  if (wasClearedBefore && !isClearedAfter) {
    const netClearBonus = todayEvents
      .filter(
        (e) =>
          e.reason === "clear_bonus" ||
          (e.reason === "undo" && e.issueId === null && e.stat === null),
      )
      .reduce((sum, e) => sum + e.amount, 0);

    if (netClearBonus > 0) {
      undoEvents.push({
        day: ensured.today,
        stat: null,
        amount: -netClearBonus,
        reason: "undo",
        issueId: null,
      });
      totalReversed += netClearBonus;
    }
  }

  await repo.insertXpEvents(undoEvents);

  return {
    ok: true,
    toast: {
      title: totalReversed > 0 ? `Undid quest (-${totalReversed} XP)` : "Undid quest",
      variant: "neutral",
    },
    levelUp: null,
  };
}

export async function takeExtraQuest(
  repo: GameRepo,
  templateId: string,
  now: Date = new Date(),
): Promise<ActionResult> {
  const ensured = await ensureToday(repo, now);
  const template = ensured.templates.find((t) => t.id === templateId && t.active);

  if (!template || template.kind === "redemption" || template.kind === "rest") {
    return { ok: false, message: "Quest is not available as an Extra." };
  }

  if (ensured.todayIssues.some((i) => i.templateId === templateId)) {
    return { ok: false, message: "Already in today's quest list." };
  }

  await repo.insertIssuesIdempotent(ensured.today, [{ templateId, slot: "extra" }]);

  return {
    ok: true,
    toast: {
      title: "ADDED EXTRA",
      detail: template.title,
      variant: "accent",
    },
    levelUp: null,
  };
}

export async function rerollAssignedQuest(
  repo: GameRepo,
  issueId: string,
  now: Date = new Date(),
): Promise<ActionResult> {
  const ensured = await ensureToday(repo, now, { includeAllXpEvents: true });
  const issue = ensured.todayIssues.find((i) => i.id === issueId);

  if (!issue) {
    return { ok: false, message: "Quest not found." };
  }
  if (issue.slot !== "assigned") {
    return { ok: false, message: "Only Assigned quests can be rerolled." };
  }
  if (issue.status !== "pending") {
    return { ok: false, message: "Cannot reroll a completed quest." };
  }

  const oldTemplate = ensured.templates.find((t) => t.id === issue.templateId);
  if (!oldTemplate) {
    return { ok: false, message: "Quest template not found." };
  }

  const allEvents = ensured.allXpEvents ?? (await repo.listXpEvents());
  const totalPlayerXp = sumPlayerXp(allEvents);
  const rerollsToday = allEvents.filter(
    (e) => e.day === ensured.today && e.reason === "reroll_cost",
  ).length;
  const cost = rerollCost(oldTemplate.xpFull, rerollsToday + 1);

  if (!canAffordReroll(totalPlayerXp, cost)) {
    return {
      ok: false,
      message: `Insufficient XP (need ${cost} XP above current level floor).`,
    };
  }

  const lastCompletedByTemplate = await buildLastCompletedMap(repo, ensured.today);
  const replacement = pickReplacement({
    day: ensured.today,
    weakestStat: ensured.weakestStat,
    templates: ensured.templates,
    lastCompletedByTemplate,
    excludeTemplateIds: ensured.todayIssues.map((i) => i.templateId),
  });

  if (!replacement) {
    return { ok: false, message: "No eligible replacement quests available today." };
  }

  await repo.insertXpEvents([
    {
      day: ensured.today,
      stat: null,
      amount: -cost,
      reason: "reroll_cost",
      issueId: issue.id,
    },
  ]);
  await repo.replaceIssueTemplate(issue.id, replacement.id);

  return {
    ok: true,
    cost,
    toast: {
      title: `REROLLED (-${cost} XP)`,
      detail: replacement.title,
      variant: "accent",
    },
    levelUp: null,
  };
}

import { closeDays, isDayCleared } from "@/lib/game/day-close";
import { issueDay } from "@/lib/game/picker";
import {
  REDEMPTION_TEMPLATE_SLUG,
  SEED_TEMPLATES,
  TRAIN_TEMPLATE_SLUG,
} from "@/lib/game/seed";
import { addDays, dayKey, unclosedDays } from "@/lib/game/time";
import { advanceTrain } from "@/lib/game/train";
import {
  STAT_KEYS,
  type DailyIssue,
  type DayKey,
  type DayResult,
  type PlayerState,
  type QuestTemplate,
  type StatKey,
  type XpEvent,
} from "@/lib/game/types";
import { UNLOCK_WINDOW_DAYS, checkAnchorUnlock } from "@/lib/game/unlock";
import { findWeakestStat } from "@/lib/game/xp";
import type { GameRepo } from "@/server/repo";

export interface EnsureTodayOptions {
  includeAllXpEvents?: boolean;
}

export interface EnsureTodayResult {
  today: DayKey;
  state: PlayerState;
  templates: QuestTemplate[];
  todayIssues: DailyIssue[];
  latestDayResult: DayResult | null;
  weakestStat: StatKey;
  newlyUnlockedTemplate: QuestTemplate | null;
  allXpEvents?: XpEvent[];
}

function weakestStatFromEvents(events: readonly XpEvent[], today: DayKey): StatKey {
  const startDay = addDays(today, -7);
  const totals: Record<StatKey, number> = { VIT: 0, AURA: 0, INT: 0, CRAFT: 0 };

  for (const event of events) {
    if (
      event.day >= startDay &&
      event.day < today &&
      event.stat !== null &&
      STAT_KEYS.includes(event.stat)
    ) {
      totals[event.stat] += event.amount;
    }
  }

  return findWeakestStat(totals);
}

export async function buildLastCompletedMap(
  repo: GameRepo,
  beforeDay: DayKey,
): Promise<Record<string, DayKey>> {
  const completed = await repo.listCompletedIssuesBefore(beforeDay);
  const map: Record<string, DayKey> = {};
  for (const issue of completed) {
    const existing = map[issue.templateId];
    if (!existing || issue.day > existing) {
      map[issue.templateId] = issue.day;
    }
  }
  return map;
}

export async function ensureToday(
  repo: GameRepo,
  now: Date = new Date(),
  options: EnsureTodayOptions = {},
): Promise<EnsureTodayResult> {
  const today = dayKey(now);
  const includeAllXpEvents = options.includeAllXpEvents === true;

  // Single parallel wave for the warm-day path (replaces 6-7 sequential RTTs).
  const [initialState, initialTemplates, initialTodayIssues, initialLatestResult, xpSlice] =
    await Promise.all([
      repo.getPlayerState(),
      repo.listTemplates(),
      repo.listIssuesByDays([today]),
      repo.getLatestDayResult(),
      includeAllXpEvents
        ? repo.listXpEvents()
        : repo.listXpEventsRange(addDays(today, -7), addDays(today, -1)),
    ]);

  let state = initialState;
  let templates = initialTemplates;
  let todayIssues = initialTodayIssues;
  let latestDayResult = initialLatestResult;
  const weakestStat = weakestStatFromEvents(xpSlice, today);

  // Fast path: already initialized, no unclosed past days, today already issued.
  if (state !== null && templates.length > 0 && state.lastClosedDay !== null) {
    const pendingClose = unclosedDays(state.lastClosedDay, today);
    const hasCore = todayIssues.some(
      (i) => i.slot === "anchor" || i.slot === "assigned",
    );
    const redemptionSatisfied =
      !state.debuffActive || todayIssues.some((i) => i.slot === "redemption");

    if (pendingClose.length === 0 && hasCore && redemptionSatisfied) {
      return {
        today,
        state,
        templates,
        todayIssues,
        latestDayResult,
        weakestStat,
        newlyUnlockedTemplate: null,
        allXpEvents: includeAllXpEvents ? xpSlice : undefined,
      };
    }
  }

  // Cold / rollover path: seed if needed, close past days, check unlocks, issue today.
  if (templates.length === 0) {
    templates = await repo.seedTemplates(SEED_TEMPLATES);
  }

  if (!state) {
    state = await repo.upsertPlayerState({
      trainSlotIndex: 0,
      debuffActive: false,
      assignedCount: 2,
      lastClosedDay: addDays(today, -1),
    });
  }

  const earliestDay =
    state.lastClosedDay === null ? await repo.getEarliestIssueDay() : null;
  const daysToClose = unclosedDays(state.lastClosedDay, today, earliestDay);

  if (daysToClose.length > 0) {
    const pastIssues = await repo.listIssuesByDays(daysToClose);

    const clearedByDay: Record<DayKey, boolean> = {};
    for (const day of daysToClose) {
      clearedByDay[day] = isDayCleared(pastIssues.filter((i) => i.day === day));
    }

    const closeOut = closeDays({
      previousResult: latestDayResult,
      debuffActive: state.debuffActive,
      unclosedDays: daysToClose,
      clearedByDay,
    });

    const trainTemplateId = templates.find(
      (t) => t.slug === TRAIN_TEMPLATE_SLUG,
    )?.id;

    let trainSlotIndex = state.trainSlotIndex;
    for (const day of daysToClose) {
      const trainDone =
        trainTemplateId !== undefined &&
        pastIssues.some(
          (i) =>
            i.day === day &&
            i.templateId === trainTemplateId &&
            (i.status === "full" || i.status === "min"),
        );
      trainSlotIndex = advanceTrain(trainSlotIndex, trainDone);
    }

    await repo.upsertDayResults(closeOut.results);
    latestDayResult =
      closeOut.results[closeOut.results.length - 1] ?? latestDayResult;

    state = await repo.upsertPlayerState({
      ...state,
      trainSlotIndex,
      debuffActive: closeOut.debuffActive,
      lastClosedDay: closeOut.lastClosedDay ?? state.lastClosedDay,
    });
  }

  const hasCoreIssues = todayIssues.some(
    (i) => i.slot === "anchor" || i.slot === "assigned",
  );

  let newlyUnlockedTemplate: QuestTemplate | null = null;
  if (daysToClose.length > 0 || !hasCoreIssues) {
    const recentResults = await repo.listDayResultsSince(
      addDays(today, -UNLOCK_WINDOW_DAYS),
    );
    const unlockCandidate = checkAnchorUnlock(templates, recentResults, today);
    if (unlockCandidate) {
      newlyUnlockedTemplate = await repo.promoteTemplateToAnchor(
        unlockCandidate.id,
        today,
      );
      templates = templates.map((t) =>
        t.id === newlyUnlockedTemplate!.id ? newlyUnlockedTemplate! : t,
      );
    }
  }

  if (!hasCoreIssues) {
    const lastCompletedByTemplate = await buildLastCompletedMap(repo, today);
    const specs = issueDay({
      day: today,
      trainSlotIndex: state.trainSlotIndex,
      assignedCount: state.assignedCount,
      weakestStat,
      templates,
      lastCompletedByTemplate,
    });
    todayIssues = await repo.insertIssuesIdempotent(today, specs);
  }

  if (state.debuffActive) {
    const hasRedemption = todayIssues.some((i) => i.slot === "redemption");
    if (!hasRedemption) {
      const redemptionTemplate = templates.find(
        (t) => t.slug === REDEMPTION_TEMPLATE_SLUG,
      );
      if (redemptionTemplate) {
        todayIssues = await repo.insertIssuesIdempotent(today, [
          { templateId: redemptionTemplate.id, slot: "redemption" },
        ]);
      }
    }
  }

  return {
    today,
    state,
    templates,
    todayIssues,
    latestDayResult,
    weakestStat,
    newlyUnlockedTemplate,
    allXpEvents: includeAllXpEvents ? xpSlice : undefined,
  };
}

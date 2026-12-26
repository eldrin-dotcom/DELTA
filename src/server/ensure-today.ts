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
} from "@/lib/game/types";
import { UNLOCK_WINDOW_DAYS, checkAnchorUnlock } from "@/lib/game/unlock";
import { findWeakestStat } from "@/lib/game/xp";
import type { GameRepo } from "@/server/repo";

export interface EnsureTodayResult {
  today: DayKey;
  state: PlayerState;
  templates: QuestTemplate[];
  todayIssues: DailyIssue[];
  latestDayResult: DayResult | null;
  weakestStat: StatKey;
  newlyUnlockedTemplate: QuestTemplate | null;
}

export async function computeWeakestStat7d(
  repo: GameRepo,
  today: DayKey,
): Promise<StatKey> {
  const startDay = addDays(today, -7);
  const events = await repo.listXpEventsRange(startDay, addDays(today, -1));
  const totals: Record<StatKey, number> = { VIT: 0, AURA: 0, INT: 0, CRAFT: 0 };

  for (const event of events) {
    if (event.stat !== null && STAT_KEYS.includes(event.stat)) {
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
): Promise<EnsureTodayResult> {
  const today = dayKey(now);

  let state = await repo.getPlayerState();
  let templates = await repo.listTemplates();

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
    const [pastIssues, previousResult] = await Promise.all([
      repo.listIssuesByDays(daysToClose),
      repo.getLatestDayResult(),
    ]);

    const clearedByDay: Record<DayKey, boolean> = {};
    for (const day of daysToClose) {
      clearedByDay[day] = isDayCleared(pastIssues.filter((i) => i.day === day));
    }

    const closeOut = closeDays({
      previousResult,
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

    state = await repo.upsertPlayerState({
      ...state,
      trainSlotIndex,
      debuffActive: closeOut.debuffActive,
      lastClosedDay: closeOut.lastClosedDay ?? state.lastClosedDay,
    });
  }

  const recentResults = await repo.listDayResultsSince(
    addDays(today, -UNLOCK_WINDOW_DAYS),
  );
  let newlyUnlockedTemplate: QuestTemplate | null = null;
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

  const weakestStat = await computeWeakestStat7d(repo, today);
  let todayIssues = await repo.listIssuesByDays([today]);
  const hasCoreIssues = todayIssues.some(
    (i) => i.slot === "anchor" || i.slot === "assigned",
  );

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

  const latestDayResult = await repo.getLatestDayResult();

  return {
    today,
    state,
    templates,
    todayIssues,
    latestDayResult,
    weakestStat,
    newlyUnlockedTemplate,
  };
}

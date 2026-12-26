import { addDays } from "@/lib/game/time";
import type { DayKey, DayResult, QuestTemplate } from "@/lib/game/types";

export const UNLOCK_REQUIRED_CLEARS = 10;
export const UNLOCK_WINDOW_DAYS = 14;

export function checkAnchorUnlock(
  templates: readonly QuestTemplate[],
  dayResults: readonly DayResult[],
  today: DayKey,
): QuestTemplate | null {
  const nextCandidate = templates
    .filter(
      (t) =>
        t.active &&
        t.kind === "pool" &&
        t.unlockOrder !== null &&
        t.unlockedAt === null,
    )
    .sort((a, b) => a.unlockOrder! - b.unlockOrder!)[0];

  if (!nextCandidate) {
    return null;
  }

  let lastUnlockDay: DayKey | null = null;
  for (const t of templates) {
    if (t.unlockOrder !== null && t.unlockedAt !== null) {
      if (lastUnlockDay === null || t.unlockedAt > lastUnlockDay) {
        lastUnlockDay = t.unlockedAt;
      }
    }
  }

  const windowStart = addDays(today, -UNLOCK_WINDOW_DAYS);
  const effectiveStart =
    lastUnlockDay !== null && lastUnlockDay > windowStart ? lastUnlockDay : windowStart;

  const clearedInWindow = dayResults.filter(
    (r) => r.outcome === "cleared" && r.day >= effectiveStart && r.day < today,
  ).length;

  return clearedInWindow >= UNLOCK_REQUIRED_CLEARS ? nextCandidate : null;
}

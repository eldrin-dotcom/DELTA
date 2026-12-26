import type { DailyIssue, DayKey, DayOutcome, DayResult } from "@/lib/game/types";

export const MAX_SHIELDS = 2;
export const SHIELD_STREAK_INTERVAL = 7;

export interface DayCloseInput {
  previousResult: DayResult | null;
  debuffActive: boolean;
  unclosedDays: readonly DayKey[];
  clearedByDay: Readonly<Record<DayKey, boolean>>;
}

export interface DayCloseOutput {
  results: DayResult[];
  debuffActive: boolean;
  newlyDebuffed: boolean;
  lastClosedDay: DayKey | null;
}

export function isDayCleared(issues: readonly Pick<DailyIssue, "slot" | "status">[]): boolean {
  const required = issues.filter(
    (issue) => issue.slot === "anchor" || issue.slot === "assigned",
  );
  if (required.length === 0) {
    return false;
  }
  return required.every((issue) => issue.status === "full" || issue.status === "min");
}

function wasUnabsorbedMiss(outcome: DayOutcome | null): boolean {
  return outcome === "warning" || outcome === "debuffed";
}

export function closeDays(input: DayCloseInput): DayCloseOutput {
  let streak = input.previousResult?.streakAfter ?? 0;
  let shields = input.previousResult?.shieldsAfter ?? 0;
  let prevOutcome: DayOutcome | null = input.previousResult?.outcome ?? null;
  let debuffActive = input.debuffActive;
  let newlyDebuffed = false;
  let lastClosedDay: DayKey | null = input.previousResult?.day ?? null;

  const results: DayResult[] = [];

  for (const day of input.unclosedDays) {
    const cleared = input.clearedByDay[day] === true;
    let outcome: DayOutcome;

    if (cleared) {
      streak += 1;
      if (streak % SHIELD_STREAK_INTERVAL === 0) {
        shields = Math.min(MAX_SHIELDS, shields + 1);
      }
      outcome = "cleared";
    } else if (shields > 0) {
      shields -= 1;
      outcome = "shielded";
    } else if (wasUnabsorbedMiss(prevOutcome)) {
      streak = 0;
      if (!debuffActive) {
        newlyDebuffed = true;
      }
      debuffActive = true;
      outcome = "debuffed";
    } else {
      outcome = "warning";
    }

    results.push({
      day,
      outcome,
      streakAfter: streak,
      shieldsAfter: shields,
    });
    prevOutcome = outcome;
    lastClosedDay = day;
  }

  return {
    results,
    debuffActive,
    newlyDebuffed,
    lastClosedDay,
  };
}

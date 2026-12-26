import type { StatKey } from "@/lib/game/types";

export const STAT_DAILY_CAP = 75;
export const WEAKEST_STAT_BONUS_RATE = 0.25;
export const CLEAR_BONUS_RATE = 0.2;

const WEAKEST_TIE_ORDER: readonly StatKey[] = ["CRAFT", "AURA", "INT", "VIT"] as const;

export function minXp(xpFull: number): number {
  return Math.floor(Math.max(0, xpFull) / 2);
}

export function weakestStatBonus(baseXp: number, isWeakestStatAssigned: boolean): number {
  if (!isWeakestStatAssigned || baseXp <= 0) {
    return 0;
  }
  return Math.floor(baseXp * WEAKEST_STAT_BONUS_RATE);
}

export function applyStatCap(
  proposedXp: number,
  statXpEarnedToday: number,
  cap: number = STAT_DAILY_CAP,
): { awarded: number; capped: boolean } {
  if (proposedXp <= 0) {
    return { awarded: 0, capped: false };
  }
  const remaining = Math.max(0, cap - statXpEarnedToday);
  const awarded = Math.min(proposedXp, remaining);
  return {
    awarded,
    capped: proposedXp > remaining,
  };
}

export function clearBonus(baseXpSoFarToday: number, debuffActive: boolean): number {
  if (debuffActive || baseXpSoFarToday <= 0) {
    return 0;
  }
  return Math.floor(baseXpSoFarToday * CLEAR_BONUS_RATE);
}

export function postClearMultiplierBonus(
  awardedBaseXp: number,
  dayCleared: boolean,
  debuffActive: boolean,
): number {
  if (!dayCleared || debuffActive || awardedBaseXp <= 0) {
    return 0;
  }
  return Math.floor(awardedBaseXp * CLEAR_BONUS_RATE);
}

export function findWeakestStat(xpLast7Days: Record<StatKey, number>): StatKey {
  let weakest: StatKey = WEAKEST_TIE_ORDER[0]!;
  let minVal = xpLast7Days[weakest];

  for (const stat of WEAKEST_TIE_ORDER) {
    const val = xpLast7Days[stat];
    if (val < minVal) {
      minVal = val;
      weakest = stat;
    }
  }

  return weakest;
}

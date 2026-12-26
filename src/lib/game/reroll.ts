import { levelFromTotal } from "@/lib/game/levels";

export function rerollCost(xpFull: number, rerollIndexToday: number): number {
  if (!Number.isInteger(rerollIndexToday) || rerollIndexToday < 1) {
    throw new RangeError(`rerollIndexToday must be >= 1, got ${rerollIndexToday}`);
  }
  if (xpFull < 0) {
    throw new RangeError(`xpFull must be non-negative, got ${xpFull}`);
  }
  return Math.floor(0.5 * xpFull * Math.pow(2, rerollIndexToday - 1));
}

export function canAffordReroll(totalPlayerXp: number, cost: number): boolean {
  const { into } = levelFromTotal(totalPlayerXp);
  return cost <= into;
}

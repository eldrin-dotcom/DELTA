export type CardioTier = "easy" | "brisk" | "run";

export const WALK_RUN_MIN_XP = 5;
export const WALK_RUN_MAX_XP = 35;
export const WALK_RUN_FULL_XP_THRESHOLD = 20;

export interface WalkRunScore {
  distanceKm: number;
  durationMin: number;
  speedKmh: number;
  paceMinPerKm: number;
  tier: CardioTier;
  xp: number;
  mode: "full" | "min";
}

export function calculateWalkRunXp(
  distanceKm: number,
  durationMin: number,
): WalkRunScore {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 100) {
    throw new RangeError("distanceKm must be between 0 and 100");
  }
  if (!Number.isFinite(durationMin) || durationMin <= 0 || durationMin > 600) {
    throw new RangeError("durationMin must be between 0 and 600");
  }

  const speedKmh = distanceKm / (durationMin / 60);
  const paceMinPerKm = durationMin / distanceKm;

  let tier: CardioTier;
  let paceMultiplier: number;
  if (speedKmh >= 7.5) {
    tier = "run";
    paceMultiplier = 1.2;
  } else if (speedKmh >= 5.0) {
    tier = "brisk";
    paceMultiplier = 1.1;
  } else {
    tier = "easy";
    paceMultiplier = 1.0;
  }

  const rawXp = Math.floor((distanceKm * 6 + durationMin * 0.25) * paceMultiplier);
  const xp = Math.min(WALK_RUN_MAX_XP, Math.max(WALK_RUN_MIN_XP, rawXp));
  const mode: "full" | "min" = xp >= WALK_RUN_FULL_XP_THRESHOLD ? "full" : "min";

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    durationMin: Number(durationMin.toFixed(1)),
    speedKmh: Number(speedKmh.toFixed(2)),
    paceMinPerKm: Number(paceMinPerKm.toFixed(2)),
    tier,
    xp,
    mode,
  };
}

export function formatPace(paceMinPerKm: number): string {
  const totalSeconds = Math.round(paceMinPerKm * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

export interface LevelProgress {
  level: number;
  into: number;
  next: number;
  floorXp: number;
}

export function xpToNext(level: number): number {
  if (!Number.isInteger(level) || level < 1) {
    throw new RangeError(`level must be a positive integer, got ${level}`);
  }
  return Math.floor(100 * Math.pow(level, 1.4));
}

export function levelFromTotal(totalXp: number): LevelProgress {
  let level = 1;
  let floorXp = 0;
  let remaining = Math.max(0, Math.floor(totalXp));

  while (remaining >= xpToNext(level)) {
    const needed = xpToNext(level);
    remaining -= needed;
    floorXp += needed;
    level += 1;
  }

  return {
    level,
    into: remaining,
    next: xpToNext(level),
    floorXp,
  };
}

import type { DayKey } from "@/lib/game/types";

export const MANILA_TIMEZONE = "Asia/Manila";

const MS_PER_DAY = 86_400_000;

const manilaDayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toUtcMs(day: DayKey): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

function fromUtcMs(ms: number): DayKey {
  const date = new Date(ms);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dayKey(instant: Date): DayKey {
  return manilaDayFormatter.format(instant);
}

export function addDays(day: DayKey, delta: number): DayKey {
  return fromUtcMs(toUtcMs(day) + delta * MS_PER_DAY);
}

export function diffDays(fromDay: DayKey, toDay: DayKey): number {
  return Math.round((toUtcMs(toDay) - toUtcMs(fromDay)) / MS_PER_DAY);
}

export function unclosedDays(
  lastClosedDay: DayKey | null,
  today: DayKey,
  firstIssuedDay: DayKey | null = null,
): DayKey[] {
  let cursor: DayKey;
  if (lastClosedDay !== null) {
    cursor = addDays(lastClosedDay, 1);
  } else if (firstIssuedDay !== null) {
    cursor = firstIssuedDay;
  } else {
    return [];
  }

  const days: DayKey[] = [];
  while (cursor < today) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

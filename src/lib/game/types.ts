export type StatKey = "VIT" | "AURA" | "INT" | "CRAFT";

export const STAT_KEYS: readonly StatKey[] = ["VIT", "AURA", "INT", "CRAFT"] as const;

export type QuestKind = "anchor" | "pool" | "rest" | "redemption";

export type IssueSlot = "anchor" | "assigned" | "extra" | "redemption";

export type IssueStatus = "pending" | "full" | "min";

export type DayOutcome = "cleared" | "shielded" | "warning" | "debuffed";

export type XpReason =
  | "quest_full"
  | "quest_min"
  | "capped"
  | "clear_bonus"
  | "multiplier"
  | "reroll_cost"
  | "undo";

export type TrainSlot = "D1" | "D2" | "D3" | "D4" | "REST";

/** YYYY-MM-DD in Asia/Manila timezone. */
export type DayKey = string;

export interface QuestTemplate {
  id: string;
  slug: string;
  stat: StatKey | null;
  title: string;
  fullDesc: string;
  minDesc: string | null;
  xpFull: number;
  kind: QuestKind;
  cadenceDays: number | null;
  unlockOrder: number | null;
  unlockedAt: DayKey | null;
  active: boolean;
}

export interface WalkRunMetadata {
  distanceKm: number;
  durationMin: number;
  paceMinPerKm: number;
  tier: "easy" | "brisk" | "run";
  calculatedXp: number;
}

export interface DailyIssue {
  id: string;
  day: DayKey;
  templateId: string;
  slot: IssueSlot;
  status: IssueStatus;
  completedAt: string | null;
  metadata?: WalkRunMetadata | null;
}

export interface XpEvent {
  id: string;
  day: DayKey;
  stat: StatKey | null;
  amount: number;
  reason: XpReason;
  issueId: string | null;
}

export interface DayResult {
  day: DayKey;
  outcome: DayOutcome;
  streakAfter: number;
  shieldsAfter: number;
}

export interface PlayerState {
  trainSlotIndex: number;
  debuffActive: boolean;
  assignedCount: number;
  lastClosedDay: DayKey | null;
}

import type { TrainSlot } from "@/lib/game/types";

export const TRAIN_SEQUENCE: readonly TrainSlot[] = [
  "D1",
  "D2",
  "REST",
  "D3",
  "D4",
  "REST",
  "REST",
] as const;

const SLOT_LABELS: Record<TrainSlot, string> = {
  D1: "Day 1 · Push (Width & Chest)",
  D2: "Day 2 · Pull (V-Taper & Posture)",
  D3: "Day 3 · Legs & Core",
  D4: "Day 4 · Upper Pump & Shoulders",
  REST: "Active Recovery (Rest Slot)",
};

function normalizeIndex(index: number): number {
  const len = TRAIN_SEQUENCE.length;
  return ((index % len) + len) % len;
}

export function currentTrainSlot(index: number): TrainSlot {
  return TRAIN_SEQUENCE[normalizeIndex(index)]!;
}

export function isRestSlot(index: number): boolean {
  return currentTrainSlot(index) === "REST";
}

export function trainSlotLabel(slot: TrainSlot): string {
  return SLOT_LABELS[slot];
}

export function advanceTrain(index: number, trainCompleted: boolean): number {
  const normalized = normalizeIndex(index);
  if (isRestSlot(normalized) || trainCompleted) {
    return (normalized + 1) % TRAIN_SEQUENCE.length;
  }
  return normalized;
}

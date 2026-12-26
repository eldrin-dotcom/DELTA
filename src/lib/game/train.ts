import type { TrainSlot } from "@/lib/game/types";

export interface WorkoutExercise {
  name: string;
  sets: number;
  reps: string;
}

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

export const TRAIN_EXERCISES: Record<TrainSlot, readonly WorkoutExercise[]> = {
  D1: [
    { name: "Decline Push-Ups", sets: 3, reps: "10–15 reps" },
    { name: "Pike Push-Ups", sets: 3, reps: "8–12 reps" },
    { name: "Band Lateral Raises", sets: 4, reps: "15–20 reps" },
    { name: "Diamond Push-Ups", sets: 3, reps: "8–12 reps" },
  ],
  D2: [
    { name: "Pull-Ups / Inverted Rows", sets: 3, reps: "6–12 reps" },
    { name: "Band Lat Pulldowns", sets: 3, reps: "12–15 reps" },
    { name: "Band Face Pulls", sets: 3, reps: "15–20 reps" },
    { name: "Band Biceps Curls", sets: 3, reps: "12–15 reps" },
  ],
  D3: [
    { name: "Bulgarian Split Squats", sets: 3, reps: "10–12 reps / leg" },
    { name: "Banded Squats", sets: 3, reps: "15–20 reps" },
    { name: "Reverse Lunges", sets: 3, reps: "10–12 reps / leg" },
    { name: "Hanging Knee Raises / Dead Bugs", sets: 3, reps: "12–15 reps" },
  ],
  D4: [
    { name: "Regular Push-Ups", sets: 3, reps: "12–20 reps" },
    { name: "Band Rows", sets: 3, reps: "12–15 reps" },
    { name: "Band Lateral Raises", sets: 4, reps: "15–20 reps" },
    { name: "Band Pull-Aparts", sets: 3, reps: "15–20 reps" },
    { name: "Plank Shoulder Taps", sets: 3, reps: "20 reps" },
  ],
  REST: [
    { name: "Easy Push-Ups", sets: 2, reps: "10 reps" },
    { name: "Band Pull-Aparts", sets: 2, reps: "15 reps" },
    { name: "Bodyweight Squats", sets: 2, reps: "15 reps" },
  ],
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

export function trainSlotExercises(slot: TrainSlot): readonly WorkoutExercise[] {
  return TRAIN_EXERCISES[slot];
}

export function advanceTrain(index: number, trainCompleted: boolean): number {
  const normalized = normalizeIndex(index);
  if (isRestSlot(normalized) || trainCompleted) {
    return (normalized + 1) % TRAIN_SEQUENCE.length;
  }
  return normalized;
}

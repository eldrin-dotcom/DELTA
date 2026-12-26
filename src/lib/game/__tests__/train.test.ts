import { describe, expect, it } from "vitest";
import {
  TRAIN_SEQUENCE,
  advanceTrain,
  currentTrainSlot,
  isRestSlot,
  trainSlotExercises,
  trainSlotLabel,
} from "@/lib/game/train";

describe("train rotation", () => {
  it("uses the 7-slot D1, D2, REST, D3, D4, REST, REST sequence", () => {
    expect(TRAIN_SEQUENCE).toEqual(["D1", "D2", "REST", "D3", "D4", "REST", "REST"]);
    expect(currentTrainSlot(0)).toBe("D1");
    expect(currentTrainSlot(2)).toBe("REST");
    expect(currentTrainSlot(7)).toBe("D1");
    expect(currentTrainSlot(-1)).toBe("REST");
  });

  it("identifies rest slots and provides human-readable labels", () => {
    expect(isRestSlot(0)).toBe(false);
    expect(isRestSlot(2)).toBe(true);
    expect(isRestSlot(5)).toBe(true);
    expect(isRestSlot(6)).toBe(true);
    expect(trainSlotLabel("D1")).toContain("Push");
    expect(trainSlotLabel("REST")).toContain("Active Recovery");
  });

  it("advances a training slot only when Train was completed, otherwise pauses", () => {
    // D1 completed -> D2
    expect(advanceTrain(0, true)).toBe(1);
    // D1 missed -> stays D1
    expect(advanceTrain(0, false)).toBe(0);
    // D4 completed -> REST (index 5)
    expect(advanceTrain(4, true)).toBe(5);
    // D4 missed -> stays D4
    expect(advanceTrain(4, false)).toBe(4);
  });

  it("advances REST slots automatically at day close even if Active Recovery was missed", () => {
    expect(advanceTrain(2, false)).toBe(3);
    expect(advanceTrain(2, true)).toBe(3);
    // Wraps from index 6 back to 0 (D1)
    expect(advanceTrain(6, false)).toBe(0);
  });

  it("returns explicit sets and reps (never duration timers) for every workout slot", () => {
    for (const slot of ["D1", "D2", "D3", "D4", "REST"] as const) {
      const exercises = trainSlotExercises(slot);
      expect(exercises.length).toBeGreaterThanOrEqual(3);
      for (const ex of exercises) {
        expect(ex.sets).toBeGreaterThanOrEqual(2);
        expect(ex.reps).toContain("reps");
        expect(ex.reps).not.toMatch(/\d+s\b|\bmin\b/i);
      }
    }
  });
});

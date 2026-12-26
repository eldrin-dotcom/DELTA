"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useFeedback } from "@/components/feedback-provider";
import { calculateWalkRunXp, formatPace } from "@/lib/game/cardio";
import { completeWalkRunAction } from "@/server/actions/quests";

const TIER_LABELS = {
  easy: "Easy Walk",
  brisk: "Brisk Walk (+10%)",
  run: "Run (+20%)",
} as const;

export function WalkRunForm({ issueId }: { issueId: string }) {
  const [kmInput, setKmInput] = useState("");
  const [minInput, setMinInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const { showToast, showLevelUp } = useFeedback();

  const km = Number.parseFloat(kmInput);
  const mins = Number.parseFloat(minInput);

  let preview: ReturnType<typeof calculateWalkRunXp> | null = null;
  if (Number.isFinite(km) && Number.isFinite(mins) && km > 0 && mins > 0) {
    try {
      preview = calculateWalkRunXp(km, mins);
    } catch {
      preview = null;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!preview) return;

    const submitKm = preview.distanceKm;
    const submitMin = preview.durationMin;

    startTransition(async () => {
      const result = await completeWalkRunAction(issueId, submitKm, submitMin);
      if (result.toast) {
        showToast(result.toast);
      } else if (!result.ok && result.message) {
        showToast({ title: "INVALID INPUT", detail: result.message, variant: "warning" });
      }
      if (result.levelUp) {
        showLevelUp(result.levelUp);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2.5 border-t border-border-subtle pt-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label
            htmlFor={`walk-km-${issueId}`}
            className="block font-mono-num text-[10px] font-semibold tracking-wider text-text-muted uppercase"
          >
            Distance (km)
          </label>
          <input
            id={`walk-km-${issueId}`}
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0.1"
            max="100"
            placeholder="3.0"
            value={kmInput}
            onChange={(e) => setKmInput(e.target.value)}
            disabled={isPending}
            className="w-full rounded-sm border border-border bg-bg px-2.5 py-2 font-mono-num text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor={`walk-min-${issueId}`}
            className="block font-mono-num text-[10px] font-semibold tracking-wider text-text-muted uppercase"
          >
            Time (min)
          </label>
          <input
            id={`walk-min-${issueId}`}
            type="number"
            inputMode="decimal"
            step="1"
            min="1"
            max="600"
            placeholder="30"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            disabled={isPending}
            className="w-full rounded-sm border border-border bg-bg px-2.5 py-2 font-mono-num text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none disabled:opacity-50"
          />
        </div>
      </div>

      {preview ? (
        <div className="flex items-center justify-between rounded-sm border border-border-subtle bg-bg px-2.5 py-1.5 font-mono-num text-[11px]">
          <span className="text-text-secondary">
            {formatPace(preview.paceMinPerKm)} · {TIER_LABELS[preview.tier]}
          </span>
          <span className="font-semibold text-accent">+{preview.xp} VIT</span>
        </div>
      ) : (
        <p className="text-[11px] text-text-muted">
          Enter today&apos;s km and minutes to compute VIT XP (5–35 XP; faster pace adds up to
          +20%).
        </p>
      )}

      <button
        type="submit"
        disabled={isPending || !preview}
        className="flex min-h-10 w-full touch-manipulation items-center justify-center rounded-sm border border-accent/60 bg-accent/15 px-3 py-2 font-mono-num text-xs font-semibold tracking-wider text-accent uppercase transition-colors hover:bg-accent/25 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:border-border disabled:bg-bg disabled:text-text-muted"
      >
        {isPending
          ? "Logging..."
          : preview
            ? `Log Walk / Run · +${preview.xp} VIT`
            : "Enter km & time"}
      </button>
    </form>
  );
}

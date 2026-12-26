"use client";

import { useTransition } from "react";
import { Check, RotateCcw, ShieldAlert, Zap } from "lucide-react";
import { useFeedback } from "@/components/feedback-provider";
import type { DailyIssue, QuestTemplate } from "@/lib/game/types";
import { minXp, weakestStatBonus } from "@/lib/game/xp";
import { completeQuestAction, undoQuestAction } from "@/server/actions/quests";

interface QuestCardProps {
  issue: DailyIssue;
  template: QuestTemplate;
  subtitleOverride?: string;
  isWeakestAssigned?: boolean;
}

export function QuestCard({
  issue,
  template,
  subtitleOverride,
  isWeakestAssigned = false,
}: QuestCardProps) {
  const [isPending, startTransition] = useTransition();
  const { showToast, showLevelUp } = useFeedback();

  const isDone = issue.status === "full" || issue.status === "min";
  const isRedemption = issue.slot === "redemption";

  const fullXpDisplay =
    template.xpFull + weakestStatBonus(template.xpFull, isWeakestAssigned);
  const baseMin = minXp(template.xpFull);
  const minXpDisplay = baseMin + weakestStatBonus(baseMin, isWeakestAssigned);

  function handleComplete(mode: "full" | "min") {
    startTransition(async () => {
      const result = await completeQuestAction(issue.id, mode);
      if (result.toast) {
        showToast(result.toast);
      } else if (!result.ok && result.message) {
        showToast({ title: "BLOCKED", detail: result.message, variant: "warning" });
      }
      if (result.levelUp) {
        showLevelUp(result.levelUp);
      }
    });
  }

  function handleUndo() {
    startTransition(async () => {
      const result = await undoQuestAction(issue.id);
      if (result.toast) {
        showToast(result.toast);
      } else if (!result.ok && result.message) {
        showToast({ title: "ERROR", detail: result.message, variant: "warning" });
      }
    });
  }

  const cardBorder = isRedemption
    ? isDone
      ? "border-success/40 bg-surface/60"
      : "border-danger/60 bg-danger/5"
    : isDone
      ? "border-border-subtle bg-surface/50"
      : "border-border bg-surface";

  return (
    <article className={`rounded-md border p-3.5 transition-colors ${cardBorder}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {isRedemption ? (
              <span className="inline-flex items-center gap-1 rounded-xs border border-danger/50 bg-danger/15 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider text-danger uppercase">
                <ShieldAlert className="h-2.5 w-2.5" aria-hidden="true" />
                REDEMPTION
              </span>
            ) : (
              <span className="rounded-xs border border-border bg-bg px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider text-text-secondary uppercase">
                {template.stat}
              </span>
            )}

            {isWeakestAssigned && !isDone && (
              <span className="inline-flex items-center gap-0.5 rounded-xs border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-accent uppercase">
                <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                +25% FOCUS
              </span>
            )}

            {issue.slot === "extra" && (
              <span className="rounded-xs border border-border-subtle px-1.5 py-0.5 font-mono-num text-[10px] text-text-muted uppercase">
                EXTRA
              </span>
            )}
          </div>

          <h3
            className={`mt-1.5 text-sm font-medium leading-snug ${
              isDone ? "text-text-muted line-through" : "text-text-primary"
            }`}
          >
            {template.title}
          </h3>
          <p className="mt-0.5 text-xs text-text-secondary">
            {subtitleOverride ?? template.fullDesc}
          </p>
        </div>

        {!isRedemption && (
          <span className="shrink-0 font-mono-num text-xs font-semibold text-accent">
            +{fullXpDisplay}
          </span>
        )}
      </div>

      {isDone ? (
        <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
          <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold tracking-wider text-success uppercase">
            <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            {isRedemption
              ? "Cleared"
              : issue.status === "full"
                ? "Done · Full"
                : "Done · Min"}
          </span>
          <button
            type="button"
            disabled={isPending}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded-xs border border-border bg-bg px-2.5 py-1 font-mono-num text-[11px] font-medium text-text-secondary transition-colors hover:border-text-muted hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Undo
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2 border-t border-border-subtle pt-3">
          <div className={`grid gap-2 ${template.minDesc ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleComplete("full")}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-sm border px-3 py-2 font-mono-num text-xs font-semibold tracking-wider uppercase transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 ${
                isRedemption
                  ? "border-danger/60 bg-danger/15 text-danger hover:bg-danger/25"
                  : "border-accent/60 bg-accent/15 text-accent hover:bg-accent/25"
              }`}
            >
              {isRedemption ? "Clear Debuff" : `Full · +${fullXpDisplay}`}
            </button>

            {template.minDesc && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleComplete("min")}
                className="flex min-h-10 items-center justify-center rounded-sm border border-border bg-bg px-3 py-2 font-mono-num text-xs font-medium tracking-wider text-text-secondary uppercase transition-colors hover:border-text-muted hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
              >
                Min · +{minXpDisplay}
              </button>
            )}
          </div>

          {template.minDesc && (
            <p className="text-[11px] text-text-muted">
              <span className="font-mono-num uppercase">Min:</span> {template.minDesc}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

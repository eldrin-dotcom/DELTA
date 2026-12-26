"use client";

import { useTransition } from "react";
import { Dices, Plus } from "lucide-react";
import { useFeedback } from "@/components/feedback-provider";
import {
  rerollAssignedQuestAction,
  takeExtraQuestAction,
} from "@/server/actions/board";

interface RerollRowProps {
  issueId: string;
  title: string;
  stat: string | null;
  cost: number;
  canAfford: boolean;
  isCompleted: boolean;
}

export function RerollRow({
  issueId,
  title,
  stat,
  cost,
  canAfford,
  isCompleted,
}: RerollRowProps) {
  const [isPending, startTransition] = useTransition();
  const { showToast } = useFeedback();

  function handleReroll() {
    startTransition(async () => {
      const result = await rerollAssignedQuestAction(issueId);
      if (result.toast) {
        showToast(result.toast);
      } else if (!result.ok && result.message) {
        showToast({ title: "CANNOT REROLL", detail: result.message, variant: "warning" });
      }
    });
  }

  const disabled = isPending || isCompleted || !canAfford;

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface p-3">
      <div className="min-w-0">
        {stat && (
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-text-muted uppercase">
            {stat}
          </span>
        )}
        <p className="truncate text-sm font-medium text-text-primary">{title}</p>
        {!isCompleted && !canAfford && (
          <p className="mt-0.5 font-mono-num text-[10px] text-warning">
            Insufficient XP (floor protected)
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={handleReroll}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-accent/50 bg-accent/10 px-2.5 py-2 font-mono-num text-[11px] font-semibold text-accent uppercase transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:border-border disabled:bg-bg disabled:text-text-muted"
      >
        <Dices className="h-3.5 w-3.5" aria-hidden="true" />
        {isCompleted ? "Done" : canAfford ? `Reroll -${cost}` : "Locked"}
      </button>
    </div>
  );
}

interface BoardTemplateRowProps {
  templateId: string;
  title: string;
  fullDesc: string;
  minDesc: string | null;
  xpFull: number;
  cadenceDays: number | null;
  alreadyIssued: boolean;
  isAnchor: boolean;
}

export function BoardTemplateRow({
  templateId,
  title,
  fullDesc,
  minDesc,
  xpFull,
  cadenceDays,
  alreadyIssued,
  isAnchor,
}: BoardTemplateRowProps) {
  const [isPending, startTransition] = useTransition();
  const { showToast } = useFeedback();

  function handleTakeExtra() {
    startTransition(async () => {
      const result = await takeExtraQuestAction(templateId);
      if (result.toast) {
        showToast(result.toast);
      } else if (!result.ok && result.message) {
        showToast({ title: "UNAVAILABLE", detail: result.message, variant: "warning" });
      }
    });
  }

  return (
    <div className="flex items-start justify-between gap-3 rounded-md border border-border bg-surface p-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-sm font-medium text-text-primary">{title}</p>
          {isAnchor && (
            <span className="rounded-xs border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono-num text-[9px] font-semibold text-accent uppercase">
              ANCHOR
            </span>
          )}
          {cadenceDays !== null && (
            <span className="rounded-xs border border-border bg-bg px-1.5 py-0.5 font-mono-num text-[9px] text-text-muted uppercase">
              EVERY {cadenceDays}D
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-text-secondary">{fullDesc}</p>
        {minDesc && (
          <p className="mt-0.5 text-[11px] text-text-muted">Min: {minDesc}</p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="font-mono-num text-xs font-semibold text-accent">+{xpFull}</span>
        {alreadyIssued ? (
          <span className="rounded-xs border border-border-subtle bg-bg px-2 py-1 font-mono-num text-[10px] text-text-muted uppercase">
            Issued
          </span>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={handleTakeExtra}
            className="inline-flex items-center gap-1 rounded-sm border border-border bg-bg px-2.5 py-1.5 font-mono-num text-[10px] font-semibold text-text-primary uppercase transition-colors hover:border-accent/60 hover:text-accent focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Extra
          </button>
        )}
      </div>
    </div>
  );
}

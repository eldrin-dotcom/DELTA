import Link from "next/link";
import { LayoutGrid, Zap } from "lucide-react";
import { QuestCard } from "@/components/quest-card";
import { StatusBanner } from "@/components/status-banner";
import {
  REDEMPTION_TEMPLATE_SLUG,
  REST_TEMPLATE_SLUG,
  TRAIN_TEMPLATE_SLUG,
  WALK_RUN_TEMPLATE_SLUG,
} from "@/lib/game/seed";
import {
  currentTrainSlot,
  trainSlotExercises,
  trainSlotLabel,
  type WorkoutExercise,
} from "@/lib/game/train";
import type { QuestTemplate, TrainSlot } from "@/lib/game/types";
import { getOverviewData } from "@/server/game-service";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export const dynamic = "force-dynamic";

function resolveCardDisplay(template: QuestTemplate, activeTrainSlot: TrainSlot): {
  subtitleOverride?: string;
  minDescOverride?: string | null;
  exercises?: readonly WorkoutExercise[];
  isWalkRun?: boolean;
} {
  if (template.slug === TRAIN_TEMPLATE_SLUG) {
    return {
      subtitleOverride: trainSlotLabel(activeTrainSlot),
      minDescOverride: "1 set of each exercise (hit target reps)",
      exercises: trainSlotExercises(activeTrainSlot),
    };
  }
  if (template.slug === REST_TEMPLATE_SLUG) {
    return {
      subtitleOverride: trainSlotLabel("REST"),
      minDescOverride: "1×10 push-ups + 1×15 band pull-aparts",
      exercises: trainSlotExercises("REST"),
    };
  }
  if (template.slug === WALK_RUN_TEMPLATE_SLUG) {
    return {
      subtitleOverride: "Log distance (km) and time (min) to calculate VIT XP",
      isWalkRun: true,
    };
  }
  if (template.slug === "evening-posture-reset") {
    return {
      subtitleOverride: "2×15 band pull-aparts + 2×12 wall angels",
      minDescOverride: "1×15 band pull-aparts + 1×8 wall angels",
    };
  }
  if (template.slug === REDEMPTION_TEMPLATE_SLUG) {
    return {
      subtitleOverride: "3×10 push-ups + 2×10 band pull-aparts",
    };
  }
  return {};
}

export default async function QuestsPage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const data = await getOverviewData(repo);

  const templateById = new Map(data.templates.map((t) => [t.id, t]));
  const activeTrainSlot = currentTrainSlot(data.state.trainSlotIndex);

  const redemption = data.todayIssues.filter((i) => i.slot === "redemption");
  const anchors = data.todayIssues.filter((i) => i.slot === "anchor");
  const assigned = data.todayIssues.filter((i) => i.slot === "assigned");
  const extras = data.todayIssues.filter((i) => i.slot === "extra");

  const coreIssues = [...anchors, ...assigned];
  const coreDone = coreIssues.filter(
    (i) => i.status === "full" || i.status === "min",
  ).length;
  const clearPercent =
    coreIssues.length > 0 ? Math.round((coreDone / coreIssues.length) * 100) : 0;

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between border-b border-border pb-3">
        <div>
          <p className="font-mono-num text-[11px] tracking-wider text-text-muted uppercase">
            {data.today} · ASIA/MANILA
          </p>
          <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-text-primary">
            Daily Quests
          </h1>
        </div>
        <Link
          href="/board"
          className="inline-flex touch-manipulation items-center gap-1.5 rounded-sm border border-border bg-surface px-3 py-1.5 font-mono-num text-[11px] font-semibold tracking-wider text-accent uppercase transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          Board
        </Link>
      </div>

      <StatusBanner
        debuffActive={data.state.debuffActive}
        warningActive={data.warningActive}
        streak={data.streak}
        newlyUnlockedTitle={data.newlyUnlockedTemplate?.title}
      />

      {/* Daily Clear Meter */}
      <div className="rounded-md border border-border bg-surface p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[11px] font-semibold tracking-[0.14em] text-text-secondary uppercase">
            Daily Clear
          </span>
          <div className="flex items-center gap-2">
            {data.multiplierActive && (
              <span className="inline-flex items-center gap-1 rounded-xs border border-success/40 bg-success/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-success">
                <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                1.2× ACTIVE
              </span>
            )}
            <span className="font-mono-num text-xs font-semibold text-text-primary">
              {coreDone} / {coreIssues.length}
            </span>
          </div>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-xs bg-bg"
          role="progressbar"
          aria-valuenow={coreDone}
          aria-valuemin={0}
          aria-valuemax={coreIssues.length}
          aria-label="Daily Clear progress"
        >
          <div
            className={`h-full transition-all duration-300 ${
              data.dayClearedToday ? "bg-success" : "bg-accent"
            }`}
            style={{ width: `${clearPercent}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-text-muted">
          {data.dayClearedToday
            ? data.state.debuffActive
              ? "Core cleared. Lift active Debuff to unlock the 1.2× bonus."
              : "Daily Clear achieved. Extras now earn +20% player XP."
            : "Finish all Anchors and Assigned quests (Full or Min) for +20% Clear Bonus."}
        </p>
      </div>

      {/* Redemption Quest */}
      {redemption.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-danger uppercase">
            Redemption Quest
          </h2>
          {redemption.map((issue) => {
            const tpl = templateById.get(issue.templateId);
            if (!tpl) return null;
            const display = resolveCardDisplay(tpl, activeTrainSlot);
            return <QuestCard key={issue.id} issue={issue} template={tpl} {...display} />;
          })}
        </div>
      )}

      {/* Daily Anchors */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
            Daily Anchors
          </h2>
          <span className="font-mono-num text-[10px] text-text-muted uppercase">
            Non-negotiable
          </span>
        </div>
        {anchors.map((issue) => {
          const tpl = templateById.get(issue.templateId);
          if (!tpl) return null;
          const display = resolveCardDisplay(tpl, activeTrainSlot);
          return <QuestCard key={issue.id} issue={issue} template={tpl} {...display} />;
        })}
      </div>

      {/* System Assigned */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
            System Assigned
          </h2>
          <span className="font-mono-num text-[10px] text-accent uppercase">
            Focus: {data.weakestStat}
          </span>
        </div>
        {assigned.map((issue) => {
          const tpl = templateById.get(issue.templateId);
          if (!tpl) return null;
          const display = resolveCardDisplay(tpl, activeTrainSlot);
          return (
            <QuestCard
              key={issue.id}
              issue={issue}
              template={tpl}
              isWeakestAssigned={tpl.stat === data.weakestStat}
              {...display}
            />
          );
        })}
      </div>

      {/* Extras */}
      {extras.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
              Board Extras
            </h2>
            <span className="font-mono-num text-[10px] text-text-muted uppercase">
              Bonus XP
            </span>
          </div>
          {extras.map((issue) => {
            const tpl = templateById.get(issue.templateId);
            if (!tpl) return null;
            const display = resolveCardDisplay(tpl, activeTrainSlot);
            return <QuestCard key={issue.id} issue={issue} template={tpl} {...display} />;
          })}
        </div>
      )}
    </section>
  );
}

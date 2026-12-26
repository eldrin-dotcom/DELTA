import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BoardTemplateRow, RerollRow } from "@/components/board-controls";
import { canAffordReroll, rerollCost } from "@/lib/game/reroll";
import { STAT_KEYS } from "@/lib/game/types";
import { getOverviewData } from "@/server/game-service";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const data = await getOverviewData(repo);

  const templateById = new Map(data.templates.map((t) => [t.id, t]));
  const issuedTemplateIds = new Set(data.todayIssues.map((i) => i.templateId));
  const assignedIssues = data.todayIssues.filter((i) => i.slot === "assigned");
  const nextRerollIndex = data.rerollsToday + 1;

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between border-b border-border pb-3">
        <div>
          <p className="font-mono-num text-[11px] tracking-wider text-text-muted uppercase">
            FULL POOL · MANUAL OVERRIDE
          </p>
          <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-text-primary">
            Quest Board
          </h1>
        </div>
        <Link
          href="/quests"
          className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface px-3 py-1.5 font-mono-num text-[11px] font-semibold tracking-wider text-text-secondary uppercase transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Today
        </Link>
      </div>

      {/* Reroll Assigned Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
            Reroll Assigned Quests
          </h2>
          <span className="font-mono-num text-[10px] text-text-muted uppercase">
            Headroom: {data.playerLevel.into} XP · Used: {data.rerollsToday}
          </span>
        </div>
        <p className="text-[11px] text-text-muted">
          Anchors cannot be rerolled. Cost starts at 50% of quest XP and doubles per reroll
          today; XP cannot drop below LV.{data.playerLevel.level}.
        </p>

        {assignedIssues.map((issue) => {
          const tpl = templateById.get(issue.templateId);
          if (!tpl) return null;
          const cost = rerollCost(tpl.xpFull, nextRerollIndex);
          const affordable = canAffordReroll(data.totalPlayerXp, cost);
          return (
            <RerollRow
              key={issue.id}
              issueId={issue.id}
              title={tpl.title}
              stat={tpl.stat}
              cost={cost}
              canAfford={affordable}
              isCompleted={issue.status !== "pending"}
            />
          );
        })}
      </div>

      {/* Full Quest Pool Grouped by Stat */}
      <div className="space-y-4">
        <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
          All Active Quests
        </h2>

        {STAT_KEYS.map((stat) => {
          const statTemplates = data.templates.filter(
            (t) =>
              t.active &&
              t.stat === stat &&
              t.kind !== "rest" &&
              t.kind !== "redemption",
          );
          if (statTemplates.length === 0) return null;

          return (
            <div key={stat} className="space-y-2">
              <h3 className="font-mono-num text-[11px] font-semibold tracking-[0.18em] text-accent uppercase">
                {stat}
              </h3>
              {statTemplates.map((tpl) => (
                <BoardTemplateRow
                  key={tpl.id}
                  templateId={tpl.id}
                  title={tpl.title}
                  fullDesc={tpl.fullDesc}
                  minDesc={tpl.minDesc}
                  xpFull={tpl.xpFull}
                  cadenceDays={tpl.cadenceDays}
                  alreadyIssued={issuedTemplateIds.has(tpl.id)}
                  isAnchor={tpl.kind === "anchor"}
                />
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

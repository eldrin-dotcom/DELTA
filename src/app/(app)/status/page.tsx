import { Flame, Shield, Zap } from "lucide-react";
import { StatRadar } from "@/components/stat-radar";
import { StatusBanner } from "@/components/status-banner";
import { MAX_SHIELDS } from "@/lib/game/day-close";
import { STAT_KEYS, type StatKey } from "@/lib/game/types";
import { STAT_DAILY_CAP } from "@/lib/game/xp";
import { getOverviewData } from "@/server/game-service";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export const dynamic = "force-dynamic";

const STAT_SUBTITLES: Record<StatKey, string> = {
  VIT: "Physique",
  AURA: "Presence",
  INT: "Mastery",
  CRAFT: "Builder",
};

export default async function StatusPage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const data = await getOverviewData(repo);

  const xpPercent = Math.round((data.playerLevel.into / data.playerLevel.next) * 100);

  return (
    <section className="space-y-4">
      <div className="border-b border-border pb-3">
        <p className="font-mono-num text-[11px] tracking-wider text-text-muted uppercase">
          STATUS WINDOW · {data.today}
        </p>
        <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-text-primary">
          Player Status
        </h1>
      </div>

      <StatusBanner
        debuffActive={data.state.debuffActive}
        warningActive={data.warningActive}
        streak={data.streak}
        newlyUnlockedTitle={data.newlyUnlockedTemplate?.title}
      />

      {/* Player Level Card */}
      <div className="rounded-md border border-border bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="font-mono-num text-[11px] tracking-[0.18em] text-text-muted uppercase">
              Player Level
            </span>
            <p className="mt-1 font-mono-num text-3xl font-bold tracking-tight text-text-primary">
              LV.{data.playerLevel.level}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono-num text-[11px] tracking-wider text-text-muted uppercase">
              Total XP
            </span>
            <p className="mt-1 font-mono-num text-sm font-semibold text-accent">
              {data.totalPlayerXp.toLocaleString()} XP
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between font-mono-num text-[11px]">
            <span className="text-text-secondary">
              {data.playerLevel.into} / {data.playerLevel.next} XP
            </span>
            <span className="text-accent">{xpPercent}%</span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-xs bg-bg"
            role="progressbar"
            aria-valuenow={data.playerLevel.into}
            aria-valuemin={0}
            aria-valuemax={data.playerLevel.next}
            aria-label="Player level XP progress"
          >
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Telemetry Strip: Streak · Shields · Multiplier */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-md border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-text-muted">
            <Flame className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span className="font-mono-num text-[10px] tracking-wider uppercase">
              Streak
            </span>
          </div>
          <p className="mt-1.5 font-mono-num text-lg font-bold text-text-primary">
            {data.streak}
            <span className="ml-1 text-[11px] font-normal text-text-muted">d</span>
          </p>
        </div>

        <div className="rounded-md border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-text-muted">
            <Shield className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span className="font-mono-num text-[10px] tracking-wider uppercase">
              Shields
            </span>
          </div>
          <p className="mt-1.5 font-mono-num text-lg font-bold text-text-primary">
            {data.shields}
            <span className="text-xs font-normal text-text-muted"> / {MAX_SHIELDS}</span>
          </p>
        </div>

        <div className="rounded-md border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-text-muted">
            <Zap
              className={`h-3.5 w-3.5 ${
                data.state.debuffActive
                  ? "text-danger"
                  : data.multiplierActive
                    ? "text-success"
                    : "text-text-muted"
              }`}
              aria-hidden="true"
            />
            <span className="font-mono-num text-[10px] tracking-wider uppercase">
              Bonus
            </span>
          </div>
          <p
            className={`mt-1.5 font-mono-num text-lg font-bold ${
              data.state.debuffActive
                ? "text-danger"
                : data.multiplierActive
                  ? "text-success"
                  : "text-text-secondary"
            }`}
          >
            {data.state.debuffActive ? "LOCK" : data.multiplierActive ? "1.2×" : "1.0×"}
          </p>
        </div>
      </div>

      {/* 4-Stat Radar + Breakdown */}
      <div className="rounded-md border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
            Core Attributes
          </h2>
          <span className="font-mono-num text-[10px] text-accent uppercase">
            Weakest: {data.weakestStat}
          </span>
        </div>

        <StatRadar statLevels={data.statLevels} playerLevel={data.playerLevel.level} />

        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {STAT_KEYS.map((stat) => {
            const prog = data.statLevels[stat];
            const todayXp = data.statTodayXp[stat];
            const isCapped = todayXp >= STAT_DAILY_CAP;
            const capPercent = Math.min(100, Math.round((todayXp / STAT_DAILY_CAP) * 100));

            return (
              <div
                key={stat}
                className="rounded-sm border border-border-subtle bg-bg p-2.5"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-mono-num text-xs font-semibold text-text-primary">
                    {stat}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-accent">
                    LV.{prog.level}
                  </span>
                </div>
                <p className="text-[11px] text-text-muted">{STAT_SUBTITLES[stat]}</p>

                <div className="mt-2 flex items-center justify-between font-mono-num text-[10px] text-text-secondary">
                  <span>
                    {prog.into}/{prog.next} XP
                  </span>
                  <span className={isCapped ? "text-warning" : "text-text-muted"}>
                    {todayXp}/{STAT_DAILY_CAP}d
                  </span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-xs bg-surface-elevated">
                  <div
                    className={`h-full ${isCapped ? "bg-warning" : "bg-accent/80"}`}
                    style={{ width: `${capPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

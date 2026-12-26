"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { useFeedback } from "@/components/feedback-provider";
import type { LevelProgress } from "@/lib/game/levels";
import type { StatKey } from "@/lib/game/types";

export interface StatRadarPoint {
  stat: StatKey;
  score: number;
  level: number;
}

interface StatRadarProps {
  statLevels: Record<StatKey, LevelProgress>;
  playerLevel: number;
}

const LAST_SEEN_LEVEL_KEY = "system2027_last_seen_level";

function subscribeNoop() {
  return () => {};
}

export function StatRadar({ statLevels, playerLevel }: StatRadarProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const { showLevelUp } = useFeedback();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LAST_SEEN_LEVEL_KEY);
      const prevLevel = stored ? Number.parseInt(stored, 10) : NaN;
      if (Number.isInteger(prevLevel) && playerLevel > prevLevel) {
        showLevelUp({ from: prevLevel, to: playerLevel });
      }
      window.localStorage.setItem(LAST_SEEN_LEVEL_KEY, String(playerLevel));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [playerLevel, showLevelUp]);

  const data: StatRadarPoint[] = (["VIT", "AURA", "INT", "CRAFT"] as const).map((stat) => {
    const prog = statLevels[stat];
    const fractional = prog.level + prog.into / prog.next;
    return {
      stat,
      score: Number(fractional.toFixed(2)),
      level: prog.level,
    };
  });

  const maxScore = Math.max(2, ...data.map((d) => Math.ceil(d.score)));

  return (
    <div className="h-56 w-full" aria-label="Four-stat level radar chart">
      {isClient ? (
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <RadarChart cx="50%" cy="50%" outerRadius="74%" data={data}>
            <PolarGrid stroke="#27272A" />
            <PolarAngleAxis
              dataKey="stat"
              tick={{
                fill: "#A1A1AA",
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
              }}
            />
            <PolarRadiusAxis
              domain={[0, maxScore]}
              tick={false}
              axisLine={false}
            />
            <Radar
              name="Level"
              dataKey="score"
              stroke="#7DD3FC"
              strokeWidth={2}
              fill="#7DD3FC"
              fillOpacity={0.18}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      ) : (
        <div className="flex h-full items-center justify-center font-mono-num text-xs text-text-muted">
          LOADING RADAR...
        </div>
      )}
    </div>
  );
}

import { TRAIN_TEMPLATE_SLUG } from "@/lib/game/seed";
import { addDays, diffDays } from "@/lib/game/time";
import { isRestSlot } from "@/lib/game/train";
import type { DayKey, IssueSlot, QuestTemplate, StatKey } from "@/lib/game/types";

export interface IssuedSpec {
  templateId: string;
  slot: Extract<IssueSlot, "anchor" | "assigned">;
}

export interface IssueDayInput {
  day: DayKey;
  trainSlotIndex: number;
  assignedCount: number;
  weakestStat: StatKey;
  templates: readonly QuestTemplate[];
  lastCompletedByTemplate: Readonly<Record<string, DayKey>>;
}

export interface PickReplacementInput {
  day: DayKey;
  weakestStat: StatKey;
  templates: readonly QuestTemplate[];
  lastCompletedByTemplate: Readonly<Record<string, DayKey>>;
  excludeTemplateIds: readonly string[];
}

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function scorePoolTemplate(
  template: QuestTemplate,
  day: DayKey,
  yesterday: DayKey,
  weakestStat: StatKey,
  lastCompletedByTemplate: Readonly<Record<string, DayKey>>,
): number | null {
  const lastCompleted = lastCompletedByTemplate[template.id] ?? null;
  let score = 0;

  if (template.cadenceDays !== null) {
    if (lastCompleted === null) {
      score += 3;
    } else {
      const elapsed = diffDays(lastCompleted, day);
      if (elapsed < template.cadenceDays) {
        return null;
      }
      score += elapsed === template.cadenceDays ? 3 : 5;
    }
  } else if (lastCompleted === yesterday) {
    score -= 2;
  }

  if (template.stat === weakestStat) {
    score += 2;
  }

  return score;
}

function rankPoolCandidates(
  templates: readonly QuestTemplate[],
  day: DayKey,
  weakestStat: StatKey,
  lastCompletedByTemplate: Readonly<Record<string, DayKey>>,
  excludeIds: ReadonlySet<string>,
): QuestTemplate[] {
  const yesterday = addDays(day, -1);
  const scored: Array<{ template: QuestTemplate; score: number; tieHash: number }> = [];

  for (const template of templates) {
    if (!template.active || template.kind !== "pool" || excludeIds.has(template.id)) {
      continue;
    }
    const score = scorePoolTemplate(
      template,
      day,
      yesterday,
      weakestStat,
      lastCompletedByTemplate,
    );
    if (score === null) {
      continue;
    }
    scored.push({
      template,
      score,
      tieHash: fnv1a32(`${day}:${template.id}`),
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.tieHash - b.tieHash;
  });

  return scored.map((entry) => entry.template);
}

export function issueDay(input: IssueDayInput): IssuedSpec[] {
  const restDay = isRestSlot(input.trainSlotIndex);
  const issued: IssuedSpec[] = [];

  for (const template of input.templates) {
    if (!template.active) {
      continue;
    }
    if (restDay && template.kind === "rest") {
      issued.push({ templateId: template.id, slot: "anchor" });
    } else if (template.kind === "anchor") {
      if (restDay && template.slug === TRAIN_TEMPLATE_SLUG) {
        continue;
      }
      issued.push({ templateId: template.id, slot: "anchor" });
    }
  }

  const clampedAssignedCount = Math.min(3, Math.max(1, Math.floor(input.assignedCount)));
  const excluded = new Set(issued.map((item) => item.templateId));
  const rankedPool = rankPoolCandidates(
    input.templates,
    input.day,
    input.weakestStat,
    input.lastCompletedByTemplate,
    excluded,
  );

  for (const candidate of rankedPool.slice(0, clampedAssignedCount)) {
    issued.push({ templateId: candidate.id, slot: "assigned" });
  }

  return issued;
}

export function pickReplacement(input: PickReplacementInput): QuestTemplate | null {
  const excluded = new Set(input.excludeTemplateIds);
  const ranked = rankPoolCandidates(
    input.templates,
    input.day,
    input.weakestStat,
    input.lastCompletedByTemplate,
    excluded,
  );
  return ranked[0] ?? null;
}

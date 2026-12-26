import { describe, expect, it } from "vitest";
import { REDEMPTION_TEMPLATE_SLUG, REST_TEMPLATE_SLUG, TRAIN_TEMPLATE_SLUG } from "@/lib/game/seed";
import type {
  DailyIssue,
  DayKey,
  DayResult,
  IssueSlot,
  IssueStatus,
  PlayerState,
  QuestTemplate,
  XpEvent,
} from "@/lib/game/types";
import type { SeedQuestTemplate } from "@/lib/game/seed";
import { ensureToday } from "@/server/ensure-today";
import type { GameRepo } from "@/server/repo";

class InMemoryGameRepo implements GameRepo {
  state: PlayerState | null = null;
  templates: QuestTemplate[] = [];
  issues: DailyIssue[] = [];
  dayResults: DayResult[] = [];
  xpEvents: XpEvent[] = [];
  private idCounter = 1;

  private nextId(prefix: string): string {
    const id = `${prefix}-${this.idCounter}`;
    this.idCounter += 1;
    return id;
  }

  async getPlayerState(): Promise<PlayerState | null> {
    return this.state ? { ...this.state } : null;
  }

  async upsertPlayerState(state: PlayerState): Promise<PlayerState> {
    this.state = { ...state };
    return { ...this.state };
  }

  async seedTemplates(seeds: readonly SeedQuestTemplate[]): Promise<QuestTemplate[]> {
    for (const seed of seeds) {
      if (!this.templates.some((t) => t.slug === seed.slug)) {
        this.templates.push({
          ...seed,
          id: this.nextId("tpl"),
          unlockedAt: null,
        });
      }
    }
    return this.listTemplates();
  }

  async listTemplates(): Promise<QuestTemplate[]> {
    return this.templates.map((t) => ({ ...t }));
  }

  async promoteTemplateToAnchor(
    templateId: string,
    unlockedAt: DayKey,
  ): Promise<QuestTemplate> {
    const found = this.templates.find((t) => t.id === templateId);
    if (!found) {
      throw new Error(`Template ${templateId} not found`);
    }
    found.kind = "anchor";
    found.unlockedAt = unlockedAt;
    return { ...found };
  }

  async getEarliestIssueDay(): Promise<DayKey | null> {
    if (this.issues.length === 0) return null;
    return this.issues.map((i) => i.day).sort()[0] ?? null;
  }

  async listIssuesByDays(days: readonly DayKey[]): Promise<DailyIssue[]> {
    const daySet = new Set(days);
    return this.issues.filter((i) => daySet.has(i.day)).map((i) => ({ ...i }));
  }

  async listCompletedIssuesBefore(day: DayKey): Promise<DailyIssue[]> {
    return this.issues
      .filter((i) => i.day < day && (i.status === "full" || i.status === "min"))
      .map((i) => ({ ...i }));
  }

  async insertIssuesIdempotent(
    day: DayKey,
    specs: readonly { templateId: string; slot: IssueSlot }[],
  ): Promise<DailyIssue[]> {
    for (const spec of specs) {
      const exists = this.issues.some(
        (i) => i.day === day && i.templateId === spec.templateId,
      );
      if (!exists) {
        this.issues.push({
          id: this.nextId("iss"),
          day,
          templateId: spec.templateId,
          slot: spec.slot,
          status: "pending",
          completedAt: null,
        });
      }
    }
    return this.listIssuesByDays([day]);
  }

  async updateIssueStatus(
    issueId: string,
    status: IssueStatus,
    completedAt: string | null,
  ): Promise<DailyIssue> {
    const found = this.issues.find((i) => i.id === issueId);
    if (!found) throw new Error(`Issue ${issueId} not found`);
    found.status = status;
    found.completedAt = completedAt;
    return { ...found };
  }

  async replaceIssueTemplate(issueId: string, newTemplateId: string): Promise<DailyIssue> {
    const found = this.issues.find((i) => i.id === issueId);
    if (!found) throw new Error(`Issue ${issueId} not found`);
    found.templateId = newTemplateId;
    found.status = "pending";
    found.completedAt = null;
    return { ...found };
  }

  async getLatestDayResult(): Promise<DayResult | null> {
    if (this.dayResults.length === 0) return null;
    const sorted = [...this.dayResults].sort((a, b) => a.day.localeCompare(b.day));
    return { ...sorted[sorted.length - 1]! };
  }

  async listDayResultsSince(startDay: DayKey): Promise<DayResult[]> {
    return this.dayResults
      .filter((r) => r.day >= startDay)
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((r) => ({ ...r }));
  }

  async upsertDayResults(results: readonly DayResult[]): Promise<void> {
    for (const result of results) {
      const idx = this.dayResults.findIndex((r) => r.day === result.day);
      if (idx === -1) {
        this.dayResults.push({ ...result });
      }
    }
  }

  async listXpEvents(): Promise<XpEvent[]> {
    return this.xpEvents.map((e) => ({ ...e }));
  }

  async listXpEventsByDay(day: DayKey): Promise<XpEvent[]> {
    return this.xpEvents.filter((e) => e.day === day).map((e) => ({ ...e }));
  }

  async listXpEventsRange(startDay: DayKey, endDay: DayKey): Promise<XpEvent[]> {
    return this.xpEvents
      .filter((e) => e.day >= startDay && e.day <= endDay)
      .map((e) => ({ ...e }));
  }

  async insertXpEvents(events: readonly Omit<XpEvent, "id">[]): Promise<XpEvent[]> {
    const created = events.map((e) => ({ ...e, id: this.nextId("xp") }));
    this.xpEvents.push(...created);
    return created;
  }
}

describe("ensureToday", () => {
  it("seeds 15 templates, initializes player_state, and issues 4 Anchors + 2 Assigned on first sign-in", async () => {
    const repo = new InMemoryGameRepo();
    const day1 = new Date("2027-01-01T01:00:00Z"); // 09:00 Asia/Manila

    const result = await ensureToday(repo, day1);

    expect(result.today).toBe("2027-01-01");
    expect(result.templates).toHaveLength(15);
    expect(result.state.trainSlotIndex).toBe(0);
    expect(result.state.assignedCount).toBe(2);
    expect(result.todayIssues.filter((i) => i.slot === "anchor")).toHaveLength(4);
    expect(result.todayIssues.filter((i) => i.slot === "assigned")).toHaveLength(2);
    expect(result.todayIssues).toHaveLength(6);
  });

  it("is strictly idempotent across repeated calls on the same day", async () => {
    const repo = new InMemoryGameRepo();
    const day1 = new Date("2027-01-01T01:00:00Z");

    const first = await ensureToday(repo, day1);
    const second = await ensureToday(repo, new Date("2027-01-01T08:00:00Z"));

    expect(second.todayIssues.map((i) => i.id)).toEqual(first.todayIssues.map((i) => i.id));
    expect(repo.issues).toHaveLength(6);
  });

  it("closes a cleared yesterday, increments streak, and advances train slot D1 -> D2", async () => {
    const repo = new InMemoryGameRepo();
    const day1 = await ensureToday(repo, new Date("2027-01-01T01:00:00Z"));

    // Complete all Day 1 quests
    for (const issue of day1.todayIssues) {
      await repo.updateIssueStatus(issue.id, "full", "2027-01-01T10:00:00Z");
    }

    const day2 = await ensureToday(repo, new Date("2027-01-02T01:00:00Z"));

    expect(day2.latestDayResult).toEqual({
      day: "2027-01-01",
      outcome: "cleared",
      streakAfter: 1,
      shieldsAfter: 0,
    });
    expect(day2.state.trainSlotIndex).toBe(1); // D2
    expect(day2.state.lastClosedDay).toBe("2027-01-01");
  });

  it("pauses train rotation on missed day and triggers Warning -> Debuff + Redemption after 2 missed days", async () => {
    const repo = new InMemoryGameRepo();
    await ensureToday(repo, new Date("2027-01-01T01:00:00Z"));

    // Skip Day 1 and Day 2 completely, return on Day 3
    const day3 = await ensureToday(repo, new Date("2027-01-03T01:00:00Z"));

    expect(repo.dayResults.map((r) => [r.day, r.outcome])).toEqual([
      ["2027-01-01", "warning"],
      ["2027-01-02", "debuffed"],
    ]);
    expect(day3.state.trainSlotIndex).toBe(0); // paused on D1
    expect(day3.state.debuffActive).toBe(true);

    const redemptionTemplate = day3.templates.find(
      (t) => t.slug === REDEMPTION_TEMPLATE_SLUG,
    )!;
    const redemptionIssues = day3.todayIssues.filter((i) => i.slot === "redemption");
    expect(redemptionIssues).toHaveLength(1);
    expect(redemptionIssues[0]?.templateId).toBe(redemptionTemplate.id);
  });

  it("issues Active Recovery on REST slot and auto-advances past REST at day close", async () => {
    const repo = new InMemoryGameRepo();
    const day1 = await ensureToday(repo, new Date("2027-01-01T01:00:00Z"));
    const trainTplId = day1.templates.find((t) => t.slug === TRAIN_TEMPLATE_SLUG)!.id;
    const restTplId = day1.templates.find((t) => t.slug === REST_TEMPLATE_SLUG)!.id;

    // Complete Train on Day 1 (D1 -> D2)
    await repo.updateIssueStatus(
      day1.todayIssues.find((i) => i.templateId === trainTplId)!.id,
      "full",
      "2027-01-01T10:00:00Z",
    );
    const day2 = await ensureToday(repo, new Date("2027-01-02T01:00:00Z"));
    expect(day2.state.trainSlotIndex).toBe(1); // D2

    // Complete Train on Day 2 (D2 -> REST at index 2)
    await repo.updateIssueStatus(
      day2.todayIssues.find((i) => i.templateId === trainTplId)!.id,
      "min",
      "2027-01-02T10:00:00Z",
    );
    const day3 = await ensureToday(repo, new Date("2027-01-03T01:00:00Z"));
    expect(day3.state.trainSlotIndex).toBe(2); // REST
    expect(day3.todayIssues.map((i) => i.templateId)).toContain(restTplId);
    expect(day3.todayIssues.map((i) => i.templateId)).not.toContain(trainTplId);

    // Even if Day 3 Active Recovery isn't completed, Day 4 auto-advances to index 3 (D3)
    const day4 = await ensureToday(repo, new Date("2027-01-04T01:00:00Z"));
    expect(day4.state.trainSlotIndex).toBe(3); // D3
    expect(day4.todayIssues.map((i) => i.templateId)).toContain(trainTplId);
  });

  it("unlocks Evening Posture Reset as a 5th Anchor after 10 cleared days", async () => {
    const repo = new InMemoryGameRepo();
    for (let d = 1; d <= 10; d += 1) {
      const dateStr = `2027-01-${String(d).padStart(2, "0")}T01:00:00Z`;
      const res = await ensureToday(repo, new Date(dateStr));
      for (const issue of res.todayIssues) {
        await repo.updateIssueStatus(issue.id, "full", dateStr);
      }
    }

    const day11 = await ensureToday(repo, new Date("2027-01-11T01:00:00Z"));
    expect(day11.newlyUnlockedTemplate?.slug).toBe("evening-posture-reset");
    expect(day11.todayIssues.filter((i) => i.slot === "anchor")).toHaveLength(5);
  });
});

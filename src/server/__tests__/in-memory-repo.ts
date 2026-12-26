import type { SeedQuestTemplate } from "@/lib/game/seed";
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
import type { GameRepo } from "@/server/repo";

export class InMemoryGameRepo implements GameRepo {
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
    metadata?: DailyIssue["metadata"],
  ): Promise<DailyIssue> {
    const found = this.issues.find((i) => i.id === issueId);
    if (!found) throw new Error(`Issue ${issueId} not found`);
    found.status = status;
    found.completedAt = completedAt;
    if (metadata !== undefined) {
      found.metadata = metadata;
    }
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

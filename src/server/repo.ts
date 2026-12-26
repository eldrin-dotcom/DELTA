import type { SupabaseClient } from "@supabase/supabase-js";
import type { SeedQuestTemplate } from "@/lib/game/seed";
import type {
  DailyIssue,
  DayKey,
  DayResult,
  IssueSlot,
  IssueStatus,
  PlayerState,
  QuestTemplate,
  WalkRunMetadata,
  XpEvent,
} from "@/lib/game/types";
import type {
  DailyIssueRow,
  Database,
  DayResultRow,
  PlayerStateRow,
  QuestTemplateRow,
  XpEventRow,
} from "@/lib/supabase/database.types";

export interface GameRepo {
  getPlayerState(): Promise<PlayerState | null>;
  upsertPlayerState(state: PlayerState): Promise<PlayerState>;
  seedTemplates(templates: readonly SeedQuestTemplate[]): Promise<QuestTemplate[]>;
  listTemplates(): Promise<QuestTemplate[]>;
  promoteTemplateToAnchor(templateId: string, unlockedAt: DayKey): Promise<QuestTemplate>;
  getEarliestIssueDay(): Promise<DayKey | null>;
  listIssuesByDays(days: readonly DayKey[]): Promise<DailyIssue[]>;
  listCompletedIssuesBefore(day: DayKey): Promise<DailyIssue[]>;
  insertIssuesIdempotent(
    day: DayKey,
    issues: readonly { templateId: string; slot: IssueSlot }[],
  ): Promise<DailyIssue[]>;
  updateIssueStatus(
    issueId: string,
    status: IssueStatus,
    completedAt: string | null,
    metadata?: WalkRunMetadata | null,
  ): Promise<DailyIssue>;
  replaceIssueTemplate(issueId: string, newTemplateId: string): Promise<DailyIssue>;
  getLatestDayResult(): Promise<DayResult | null>;
  listDayResultsSince(startDay: DayKey): Promise<DayResult[]>;
  upsertDayResults(results: readonly DayResult[]): Promise<void>;
  listXpEvents(): Promise<XpEvent[]>;
  listXpEventsByDay(day: DayKey): Promise<XpEvent[]>;
  listXpEventsRange(startDay: DayKey, endDay: DayKey): Promise<XpEvent[]>;
  insertXpEvents(events: readonly Omit<XpEvent, "id">[]): Promise<XpEvent[]>;
}

function mapTemplate(row: QuestTemplateRow): QuestTemplate {
  return {
    id: row.id,
    slug: row.slug,
    stat: row.stat,
    title: row.title,
    fullDesc: row.full_desc,
    minDesc: row.min_desc,
    xpFull: row.xp_full,
    kind: row.kind,
    cadenceDays: row.cadence_days,
    unlockOrder: row.unlock_order,
    unlockedAt: row.unlocked_at,
    active: row.active,
  };
}

function mapIssue(row: DailyIssueRow): DailyIssue {
  return {
    id: row.id,
    day: row.day,
    templateId: row.template_id,
    slot: row.slot,
    status: row.status,
    completedAt: row.completed_at,
    metadata: row.metadata ?? null,
  };
}

function mapXpEvent(row: XpEventRow): XpEvent {
  return {
    id: row.id,
    day: row.day,
    stat: row.stat,
    amount: row.amount,
    reason: row.reason,
    issueId: row.issue_id,
  };
}

function mapDayResult(row: DayResultRow): DayResult {
  return {
    day: row.day,
    outcome: row.outcome,
    streakAfter: row.streak_after,
    shieldsAfter: row.shields_after,
  };
}

function mapPlayerState(row: PlayerStateRow): PlayerState {
  return {
    trainSlotIndex: row.train_slot_index,
    debuffActive: row.debuff_active,
    assignedCount: row.assigned_count,
    lastClosedDay: row.last_closed_day,
  };
}

export function createSupabaseGameRepo(
  supabase: SupabaseClient<Database>,
  userId: string,
): GameRepo {
  return {
    async getPlayerState(): Promise<PlayerState | null> {
      const { data, error } = await supabase
        .from("player_state")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(`getPlayerState failed: ${error.message}`);
      return data ? mapPlayerState(data) : null;
    },

    async upsertPlayerState(state: PlayerState): Promise<PlayerState> {
      const { data, error } = await supabase
        .from("player_state")
        .upsert(
          {
            user_id: userId,
            train_slot_index: state.trainSlotIndex,
            debuff_active: state.debuffActive,
            assigned_count: state.assignedCount,
            last_closed_day: state.lastClosedDay,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        )
        .select("*")
        .single();
      if (error) throw new Error(`upsertPlayerState failed: ${error.message}`);
      return mapPlayerState(data);
    },

    async seedTemplates(templates: readonly SeedQuestTemplate[]): Promise<QuestTemplate[]> {
      const rows = templates.map((t) => ({
        user_id: userId,
        slug: t.slug,
        stat: t.stat,
        title: t.title,
        full_desc: t.fullDesc,
        min_desc: t.minDesc,
        xp_full: t.xpFull,
        kind: t.kind,
        cadence_days: t.cadenceDays,
        unlock_order: t.unlockOrder,
        unlocked_at: null,
        active: t.active,
      }));
      const { error } = await supabase
        .from("quest_templates")
        .upsert(rows, { onConflict: "user_id,slug", ignoreDuplicates: true });
      if (error) throw new Error(`seedTemplates failed: ${error.message}`);
      return this.listTemplates();
    },

    async listTemplates(): Promise<QuestTemplate[]> {
      const { data, error } = await supabase
        .from("quest_templates")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`listTemplates failed: ${error.message}`);
      return (data ?? []).map(mapTemplate);
    },

    async promoteTemplateToAnchor(
      templateId: string,
      unlockedAt: DayKey,
    ): Promise<QuestTemplate> {
      const { data, error } = await supabase
        .from("quest_templates")
        .update({ kind: "anchor", unlocked_at: unlockedAt })
        .eq("id", templateId)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (error) throw new Error(`promoteTemplateToAnchor failed: ${error.message}`);
      return mapTemplate(data);
    },

    async getEarliestIssueDay(): Promise<DayKey | null> {
      const { data, error } = await supabase
        .from("daily_issues")
        .select("day")
        .eq("user_id", userId)
        .order("day", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`getEarliestIssueDay failed: ${error.message}`);
      return data?.day ?? null;
    },

    async listIssuesByDays(days: readonly DayKey[]): Promise<DailyIssue[]> {
      if (days.length === 0) return [];
      const { data, error } = await supabase
        .from("daily_issues")
        .select("*")
        .eq("user_id", userId)
        .in("day", [...days])
        .order("created_at", { ascending: true });
      if (error) throw new Error(`listIssuesByDays failed: ${error.message}`);
      return (data ?? []).map(mapIssue);
    },

    async listCompletedIssuesBefore(day: DayKey): Promise<DailyIssue[]> {
      const { data, error } = await supabase
        .from("daily_issues")
        .select("*")
        .eq("user_id", userId)
        .lt("day", day)
        .in("status", ["full", "min"]);
      if (error) throw new Error(`listCompletedIssuesBefore failed: ${error.message}`);
      return (data ?? []).map(mapIssue);
    },

    async insertIssuesIdempotent(
      day: DayKey,
      issues: readonly { templateId: string; slot: IssueSlot }[],
    ): Promise<DailyIssue[]> {
      if (issues.length > 0) {
        const rows = issues.map((item) => ({
          user_id: userId,
          day,
          template_id: item.templateId,
          slot: item.slot,
          status: "pending" as const,
          completed_at: null,
        }));
        const { error } = await supabase
          .from("daily_issues")
          .upsert(rows, { onConflict: "user_id,day,template_id", ignoreDuplicates: true });
        if (error) throw new Error(`insertIssuesIdempotent failed: ${error.message}`);
      }
      return this.listIssuesByDays([day]);
    },

    async updateIssueStatus(
      issueId: string,
      status: IssueStatus,
      completedAt: string | null,
      metadata?: WalkRunMetadata | null,
    ): Promise<DailyIssue> {
      const payload =
        metadata !== undefined
          ? { status, completed_at: completedAt, metadata }
          : { status, completed_at: completedAt };

      const { data, error } = await supabase
        .from("daily_issues")
        .update(payload)
        .eq("id", issueId)
        .eq("user_id", userId)
        .select("*")
        .single();

      // Graceful fallback if 0003 migration adding `metadata` hasn't been applied yet.
      if (error && metadata !== undefined && /metadata/i.test(error.message)) {
        const retry = await supabase
          .from("daily_issues")
          .update({ status, completed_at: completedAt })
          .eq("id", issueId)
          .eq("user_id", userId)
          .select("*")
          .single();
        if (retry.error) throw new Error(`updateIssueStatus failed: ${retry.error.message}`);
        return mapIssue(retry.data);
      }

      if (error) throw new Error(`updateIssueStatus failed: ${error.message}`);
      return mapIssue(data);
    },

    async replaceIssueTemplate(issueId: string, newTemplateId: string): Promise<DailyIssue> {
      const { data, error } = await supabase
        .from("daily_issues")
        .update({ template_id: newTemplateId, status: "pending", completed_at: null })
        .eq("id", issueId)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (error) throw new Error(`replaceIssueTemplate failed: ${error.message}`);
      return mapIssue(data);
    },

    async getLatestDayResult(): Promise<DayResult | null> {
      const { data, error } = await supabase
        .from("day_results")
        .select("*")
        .eq("user_id", userId)
        .order("day", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`getLatestDayResult failed: ${error.message}`);
      return data ? mapDayResult(data) : null;
    },

    async listDayResultsSince(startDay: DayKey): Promise<DayResult[]> {
      const { data, error } = await supabase
        .from("day_results")
        .select("*")
        .eq("user_id", userId)
        .gte("day", startDay)
        .order("day", { ascending: true });
      if (error) throw new Error(`listDayResultsSince failed: ${error.message}`);
      return (data ?? []).map(mapDayResult);
    },

    async upsertDayResults(results: readonly DayResult[]): Promise<void> {
      if (results.length === 0) return;
      const rows = results.map((r) => ({
        user_id: userId,
        day: r.day,
        outcome: r.outcome,
        streak_after: r.streakAfter,
        shields_after: r.shieldsAfter,
      }));
      const { error } = await supabase
        .from("day_results")
        .upsert(rows, { onConflict: "user_id,day", ignoreDuplicates: true });
      if (error) throw new Error(`upsertDayResults failed: ${error.message}`);
    },

    async listXpEvents(): Promise<XpEvent[]> {
      const { data, error } = await supabase
        .from("xp_events")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`listXpEvents failed: ${error.message}`);
      return (data ?? []).map(mapXpEvent);
    },

    async listXpEventsByDay(day: DayKey): Promise<XpEvent[]> {
      const { data, error } = await supabase
        .from("xp_events")
        .select("*")
        .eq("user_id", userId)
        .eq("day", day)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`listXpEventsByDay failed: ${error.message}`);
      return (data ?? []).map(mapXpEvent);
    },

    async listXpEventsRange(startDay: DayKey, endDay: DayKey): Promise<XpEvent[]> {
      const { data, error } = await supabase
        .from("xp_events")
        .select("*")
        .eq("user_id", userId)
        .gte("day", startDay)
        .lte("day", endDay)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`listXpEventsRange failed: ${error.message}`);
      return (data ?? []).map(mapXpEvent);
    },

    async insertXpEvents(events: readonly Omit<XpEvent, "id">[]): Promise<XpEvent[]> {
      if (events.length === 0) return [];
      const rows = events.map((e) => ({
        user_id: userId,
        day: e.day,
        stat: e.stat,
        amount: e.amount,
        reason: e.reason,
        issue_id: e.issueId,
      }));
      const { data, error } = await supabase
        .from("xp_events")
        .insert(rows)
        .select("*");
      if (error) throw new Error(`insertXpEvents failed: ${error.message}`);
      return (data ?? []).map(mapXpEvent);
    },
  };
}

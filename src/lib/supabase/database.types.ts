import type {
  DayOutcome,
  IssueSlot,
  IssueStatus,
  QuestKind,
  StatKey,
  WalkRunMetadata,
  XpReason,
} from "@/lib/game/types";

export type QuestTemplateRow = {
  id: string;
  user_id: string;
  slug: string;
  stat: StatKey | null;
  title: string;
  full_desc: string;
  min_desc: string | null;
  xp_full: number;
  kind: QuestKind;
  cadence_days: number | null;
  unlock_order: number | null;
  unlocked_at: string | null;
  active: boolean;
  created_at: string;
};

export type DailyIssueRow = {
  id: string;
  user_id: string;
  day: string;
  template_id: string;
  slot: IssueSlot;
  status: IssueStatus;
  completed_at: string | null;
  metadata?: WalkRunMetadata | null;
  created_at: string;
};

export type XpEventRow = {
  id: string;
  user_id: string;
  day: string;
  stat: StatKey | null;
  amount: number;
  reason: XpReason;
  issue_id: string | null;
  created_at: string;
};

export type DayResultRow = {
  user_id: string;
  day: string;
  outcome: DayOutcome;
  streak_after: number;
  shields_after: number;
  created_at: string;
};

export type PlayerStateRow = {
  user_id: string;
  train_slot_index: number;
  debuff_active: boolean;
  assigned_count: number;
  last_closed_day: string | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      quest_templates: {
        Row: QuestTemplateRow;
        Insert: {
          id?: string;
          user_id: string;
          slug: string;
          stat: StatKey | null;
          title: string;
          full_desc: string;
          min_desc: string | null;
          xp_full: number;
          kind: QuestKind;
          cadence_days: number | null;
          unlock_order: number | null;
          unlocked_at: string | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          slug?: string;
          stat?: StatKey | null;
          title?: string;
          full_desc?: string;
          min_desc?: string | null;
          xp_full?: number;
          kind?: QuestKind;
          cadence_days?: number | null;
          unlock_order?: number | null;
          unlocked_at?: string | null;
          active?: boolean;
        };
        Relationships: [];
      };
      daily_issues: {
        Row: DailyIssueRow;
        Insert: {
          id?: string;
          user_id: string;
          day: string;
          template_id: string;
          slot: IssueSlot;
          status?: IssueStatus;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          template_id?: string;
          slot?: IssueSlot;
          status?: IssueStatus;
          completed_at?: string | null;
          metadata?: WalkRunMetadata | null;
        };
        Relationships: [];
      };
      xp_events: {
        Row: XpEventRow;
        Insert: {
          id?: string;
          user_id: string;
          day: string;
          stat: StatKey | null;
          amount: number;
          reason: XpReason;
          issue_id: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      day_results: {
        Row: DayResultRow;
        Insert: {
          user_id: string;
          day: string;
          outcome: DayOutcome;
          streak_after: number;
          shields_after: number;
          created_at?: string;
        };
        Update: {
          outcome?: DayOutcome;
          streak_after?: number;
          shields_after?: number;
        };
        Relationships: [];
      };
      player_state: {
        Row: PlayerStateRow;
        Insert: {
          user_id: string;
          train_slot_index?: number;
          debuff_active?: boolean;
          assigned_count?: number;
          last_closed_day?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          train_slot_index?: number;
          debuff_active?: boolean;
          assigned_count?: number;
          last_closed_day?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

-- SYSTEM // 2027 — Milestone 1 Core Schema + Row Level Security
-- Apply via Supabase SQL Editor or `supabase db push`.

create table if not exists public.quest_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  stat text check (stat in ('VIT', 'AURA', 'INT', 'CRAFT')),
  title text not null,
  full_desc text not null,
  min_desc text,
  xp_full integer not null check (xp_full >= 0),
  kind text not null check (kind in ('anchor', 'pool', 'rest', 'redemption')),
  cadence_days integer check (cadence_days is null or cadence_days > 0),
  unlock_order integer,
  unlocked_at date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists idx_quest_templates_user
  on public.quest_templates (user_id);

create table if not exists public.daily_issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  template_id uuid not null references public.quest_templates(id) on delete cascade,
  slot text not null check (slot in ('anchor', 'assigned', 'extra', 'redemption')),
  status text not null default 'pending' check (status in ('pending', 'full', 'min')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, day, template_id)
);

create index if not exists idx_daily_issues_user_day
  on public.daily_issues (user_id, day);

-- Append-only XP ledger. Levels and stat totals are always derived from xp_events.
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  stat text check (stat in ('VIT', 'AURA', 'INT', 'CRAFT')),
  amount integer not null,
  reason text not null check (
    reason in (
      'quest_full',
      'quest_min',
      'capped',
      'clear_bonus',
      'multiplier',
      'reroll_cost',
      'undo'
    )
  ),
  issue_id uuid references public.daily_issues(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_xp_events_user_day
  on public.xp_events (user_id, day);

create table if not exists public.day_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  outcome text not null check (outcome in ('cleared', 'shielded', 'warning', 'debuffed')),
  streak_after integer not null check (streak_after >= 0),
  shields_after integer not null check (shields_after >= 0 and shields_after <= 2),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.player_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  train_slot_index integer not null default 0 check (train_slot_index >= 0 and train_slot_index < 7),
  debuff_active boolean not null default false,
  assigned_count integer not null default 2 check (assigned_count >= 1 and assigned_count <= 3),
  last_closed_day date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row Level Security (strict single-owner isolation)
alter table public.quest_templates enable row level security;
alter table public.daily_issues enable row level security;
alter table public.xp_events enable row level security;
alter table public.day_results enable row level security;
alter table public.player_state enable row level security;

-- quest_templates policies
create policy "quest_templates_select_own"
  on public.quest_templates for select
  using ((select auth.uid()) = user_id);

create policy "quest_templates_insert_own"
  on public.quest_templates for insert
  with check ((select auth.uid()) = user_id);

create policy "quest_templates_update_own"
  on public.quest_templates for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "quest_templates_delete_own"
  on public.quest_templates for delete
  using ((select auth.uid()) = user_id);

-- daily_issues policies
create policy "daily_issues_select_own"
  on public.daily_issues for select
  using ((select auth.uid()) = user_id);

create policy "daily_issues_insert_own"
  on public.daily_issues for insert
  with check ((select auth.uid()) = user_id);

create policy "daily_issues_update_own"
  on public.daily_issues for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "daily_issues_delete_own"
  on public.daily_issues for delete
  using ((select auth.uid()) = user_id);

-- xp_events policies (append-only: select + insert only)
create policy "xp_events_select_own"
  on public.xp_events for select
  using ((select auth.uid()) = user_id);

create policy "xp_events_insert_own"
  on public.xp_events for insert
  with check ((select auth.uid()) = user_id);

-- day_results policies
create policy "day_results_select_own"
  on public.day_results for select
  using ((select auth.uid()) = user_id);

create policy "day_results_insert_own"
  on public.day_results for insert
  with check ((select auth.uid()) = user_id);

create policy "day_results_update_own"
  on public.day_results for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- player_state policies
create policy "player_state_select_own"
  on public.player_state for select
  using ((select auth.uid()) = user_id);

create policy "player_state_insert_own"
  on public.player_state for insert
  with check ((select auth.uid()) = user_id);

create policy "player_state_update_own"
  on public.player_state for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

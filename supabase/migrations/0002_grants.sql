-- Explicit privileges for signed-in users only (anon stays denied).
-- Apply in Supabase SQL Editor if your project uses restricted default grants.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.quest_templates to authenticated;
grant select, insert, update, delete on public.daily_issues to authenticated;
grant select, insert on public.xp_events to authenticated;
grant select, insert, update on public.day_results to authenticated;
grant select, insert, update on public.player_state to authenticated;

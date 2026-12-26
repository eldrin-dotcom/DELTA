-- Adds JSON metadata column on daily_issues (for Walk/Run km + time logs)
-- and updates seeded workout copy to explicit sets & reps (no duration timers).

alter table public.daily_issues
  add column if not exists metadata jsonb;

update public.quest_templates
set
  full_desc = 'Complete all target sets & reps for today''s split',
  min_desc = '1 set of each exercise (hit target reps)'
where slug = 'train-split';

update public.quest_templates
set
  full_desc = '2×10 easy push-ups · 2×15 band pull-aparts · 2×15 bodyweight squats',
  min_desc = '1×10 push-ups + 1×15 band pull-aparts'
where slug = 'active-recovery';

update public.quest_templates
set
  full_desc = 'Log distance (km) and time (min) to calculate VIT XP (5–35 XP)',
  min_desc = 'Short walk logged (km + min)'
where slug = 'walk-run';

update public.quest_templates
set
  full_desc = '2×15 band pull-aparts + 2×12 wall angels',
  min_desc = '1×15 band pull-aparts + 1×8 wall angels'
where slug = 'evening-posture-reset';

update public.quest_templates
set
  full_desc = '3×10 push-ups + 2×10 band pull-aparts'
where slug = 'redemption';

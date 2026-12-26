# SYSTEM // 2027 — A Personal Transformation Engine

## Problem Statement
How might we turn one person into a visibly different version of himself by Dec 31, 2027 (fitter, sharper, better-groomed, shipping real builds, and in control of his money), through a series of board exams, by building daily habits that survive bad days and by **proving** the change with evidence instead of XP alone?

## Recommended Direction
**A Daily Engine with a thin Transformation Ledger.** The System picks your quests for you, so most days you never face a checklist of 11 items. Each morning it issues a short set: a few **Anchor quests**, which are the same every day and tied to a fixed cue because repetition is what builds a habit, plus 1–3 **Assigned quests** that rotate based on your training-split day, shave cycle, active Gates, and your **weakest stat** (which earns bonus XP). If you want control, a **Quest Board** toggle shows the full list. From it you can reroll an assigned quest (for an XP cost) or take on extras.

The System is designed to **forgive a slip and come down hard on a pattern**. Missing one day gives you a Warning and nothing else. Missing two days in a row triggers a Debuff and a small Redemption Quest (only one can be active). Every quest has a **minimum version** worth half XP that still counts toward your streak. So a bad day becomes a smaller win instead of a broken streak. Habits are introduced gradually: you start with 4 Anchors, and a new one unlocks every ~2 weeks of consistency. Day 1 never hits you with the whole system at once.

**Gates** handle the exams. They're blank slates: you create any number of dated milestones (an exam, a mock test, a physique check), each with optional subjects. A Gate shows a countdown, gives INT quests more weight in the final *N* weeks (you set *N*), and lightens the load the day before. The **Ledger** answers "am I different?" You record a Day 0 baseline and then do a 15-minute monthly check-in: photos (stored **on your phone only**), waist and shoulder measurements, max push-ups and pull-ups, a diagnostic quiz score, and a count of things you shipped. A side-by-side view compares Day 0 with today.

```mermaid
flowchart LR
  A["Morning: System issues quests<br/>(Anchors + Assigned)"] --> B["Complete via notification,<br/>widget, or app"]
  B --> C{"Daily Clear?"}
  C -- yes --> D["1.2x multiplier + green square"]
  C -- no, 1st miss --> E["Warning only"]
  C -- no, 2nd miss --> F["Debuff + small Redemption Quest"]
  D --> G["Monthly: Ledger check-in vs Day 0"]
  E --> G
  F --> G
```

### Treasury (Gold): finances without the chore
Gold is a **resource, not a 5th stat**. You make **one entry per day: today's total spend**, typed in during the Evening Check-In (the notification opens a single number field).
- **Rolling daily allowance:** you set a monthly budget, and the System shows `₱ left today = remaining budget ÷ remaining days`. Overspend today and tomorrow's allowance shrinks automatically. Underspend and it grows. No categories, no receipts.
- **Irregular income:** log money when it comes in (allowance, salary, freelance). The System immediately issues a **"Pay Yourself First" quest** to move a set % (you choose) to savings or to a Fund Gate.
- **Fund Gates:** savings targets (review center, exam fees, equipment) reuse the Gate model with an amount target and an optional date. Each shows progress and the ₱/week needed to reach it.
- **XP:** logging the daily spend and staying under the allowance give a small flat XP to **Player Level only** (no stat). An **under-budget streak** is shown next to the main streak. Your XP depends on the habit, not on how much money you have.
- **Widget:** `/api/stats` adds `gold_left_today` and `fund_percent`.

### Core rules
- **Level curve:** `Math.floor(100 * Math.pow(level, 1.4))`. At ~150 XP/day this puts you around level 7 by day 30 and about level 20 by December. That pace suits a one-year game.
- **Balanced stats:** each stat (VIT, AURA, INT, CRAFT) is capped at ~75 XP/day, so protein and water can't carry your level while AURA stalls.
- **Building this app counts as CRAFT**, inside the same cap. Working on the System can never earn more than studying does.
- **Daily Clear** means finishing today's issued set, not "any 3". Extras from the Quest Board give XP but don't count toward the Clear.
- **Streak Shield:** earn one per 7 cleared days (hold max 2). It absorbs a miss automatically.
- **Train split rotates; it isn't tied to weekdays.** Day 1→2→3→4 advances only when you complete a session. A missed workout pauses the rotation instead of creating debt. Progression uses a double-progression rep range: when you hit the top of the range on every set, increase band tension or tempo. Each exercise shows your last session.

### Trimmed tech stack
| Concern | Choice | Why |
|---|---|---|
| App | Next.js App Router + TS, Tailwind v4, Lucide, Recharts | As specced |
| Data/Auth | Supabase Postgres + Auth (one account, RLS on) | As specced |
| Push | `web-push` (VAPID) + `sw.js` with `Complete` / `Snooze 15m` actions | Works on Android Chrome |
| Scheduling | **Supabase `pg_cron` + `pg_net`** → one `/api/cron/dispatch` endpoint every minute (with `CRON_SECRET`) | Vercel Hobby cron runs each job only once a day and can fire any time within the hour, which breaks Snooze and timed reminders |
| Calendar | **Secret iCal URL (read-only pull)** + **prefilled "Add to Calendar" links** for blocking | No OAuth, so no 7-day refresh-token expiry and no app verification |
| Widget | `GET /api/stats?key=…` flat JSON for KWGT | As specced |
| Photos | IndexedDB/OPFS + `navigator.storage.persist()` + manual export to gallery | Stays on the phone, by your choice |
| Time | All day boundaries in `Asia/Manila`, rollover at midnight | One consistent definition of "today" for streaks, cron, and the widget |

## Key Assumptions to Validate
- [ ] **You'll trust the picker.** Log every reroll and Quest Board override for the first 14 days. If you override on more than 30% of days, fix the picker logic. Don't abandon the picker.
- [ ] **Push arrives with the phone locked.** On day 1, run the 5-second test notification with the screen off. Exempt Chrome from battery optimization if delivery is late.
- [ ] **Notifications help instead of nag.** Track completions made from notification actions vs. dismissals. If you start dismissing them, cut to 2 per day.
- [ ] **You'll actually do the monthly check-in.** Take the Day 0 baseline on Jan 1 even before the Ledger feature exists (camera plus a note, imported later). If you skip Month 1, make check-ins a recurring Gate with a push reminder.
- [ ] **Bodyweight and bands produce measurable change in 8–12 weeks.** Compare max reps and the shoulder-to-waist ratio at months 1–3. If they're flat, change the *program*, not the app.
- [ ] **Photos stored on the phone survive.** Verify that `persist()` was granted, keep a monthly export habit, and check that the photos are still there after Chrome updates.
- [ ] **Introducing habits gradually beats starting with all of them.** If 4 Anchors feel too easy by week 2, shorten the unlock interval.

## MVP Scope (build in milestones, each usable on its own)
**Rule: don't start the next milestone until you've used the current one for 7 days.**

1. **Core Loop:** auth, quest model (full + minimum versions), picker (Anchors + Assigned), Quest Board with XP-cost rerolls, XP/levels/stat caps, Status screen (level, XP bar, radar, streak), Warning→Debuff logic, installable PWA shell. *Use it daily from here on.*
2. **Train, Fuel & Treasury:** rotating 4-day split logger with last-session memory and double progression; protein/water presets (Egg +6g, Tuna +20g, Chicken +30g, Ulam +25g, PB +8g, +250ml) and a sleep log, which auto-complete VIT quests; daily spend entry, monthly budget, rolling allowance, income log + Pay Yourself First quest. *(The same quick-log UI pattern.)*
3. **System Alerts:** push subscribe and 5-second test, service worker actions, `pg_cron` dispatcher, Morning Briefing, Workout Trigger, Evening Check-In (streak warning), Snooze.
4. **Gates + Ledger:** create/edit/delete Gates, global subject library, per-subject quiz logging and trends, a weakest-subject study picker, countdown, INT weighting ramp, lighter load the day before an exam; Day 0 baseline, monthly check-in, side-by-side comparison. *(Move ahead of Milestone 2 if the first exam is within ~2 months.)*
5. **Outer World:** KWGT `/api/stats`, iCal pull as Timed Quests, "Block on Calendar" links, 90-day heatmap.

## Not Doing (and Why)
- **Two-way Google Calendar OAuth.** Refresh tokens expire after 7 days in Testing mode, and production needs verification. Pulling the iCal feed and using prefilled links covers about 90% of the value.
- **Vercel Cron.** On Hobby it runs once a day and can fire late within the hour. A single `pg_cron` dispatcher is precise and handles snoozes.
- **Cloud photo storage.** Your call, and the right one: the most sensitive data never leaves the phone.
- **Stat levels calculated from body measurements.** Any formula would be arbitrary. Showing the evidence side by side is honest and more motivating.
- **Full calorie/macro logging.** Protein and water are the levers that matter here. Logging every food item is the chore that kills tracking apps.
- **Health Connect / auto step and sleep import.** A PWA can't access it, so sleep stays a one-tap manual log.
- **GitHub auto-verification for CRAFT.** Good for v2. In v1 you self-report, and the stat cap limits any cheating.
- **AI/LLM quest generation.** A rule-based picker is predictable and debuggable, and it's free.
- **Offline write sync.** The app shell works offline, but completions need a connection (with a simple retry). A full sync engine is a project of its own.
- **Social features, leaderboards, multi-user.** It's for one player.
- **Bank / GCash / Maya integration.** There are no personal APIs, and linking accounts isn't worth the security risk. One typed number per day is enough.
- **Expense categories, receipts, per-transaction logs.** This is the money version of calorie counting, and you chose one entry per day.
- **Investing / net-worth tracking.** Out of scope for a cash-flow habit. Revisit once the emergency fund exists.

## Decisions Made
- **Starting Anchors (daily from Day 1):**
  1. **Train (VIT).** On split days, the full session. On rest days, a light minimum (e.g., 1 easy push-up set + band pull-aparts) so the habit happens *every* day without hurting recovery.
  1b. **Walk / Run (VIT).** 30 min brisk walk or easy run every day, including rest days; the minimum is a 10-min walk.
  2. **Study (INT).** Full version is the 90-min block; the minimum is 25 min. The System picks the **subject**, preferring your weakest one in the nearest Gate.
  3. **AM Face Routine (AURA).** Cleanser, moisturizer, sunscreen, cued by brushing your teeth. It takes 2 minutes, gives you a win first thing in the morning, and covers "looks good." Protein moves to Assigned quests and auto-completes from the Fuel tracker.
- **Per-subject quiz scores:** subjects live in a **global library** and attach to one or more Gates (exams in a series often share subjects). Each quiz log records subject, score / items (default 50), and date. The Gate view shows a per-subject trend and highlights the weakest subject, which then drives the study picker.
- **Exams are blank-slate Gates:** nothing is pre-seeded. You add, edit, and remove exam dates and subjects yourself as the series unfolds.
- **Photos stay on the phone only.**
- **The System picks daily quests by default**, and the Quest Board offers the full list as an override.

- **Day ends at midnight** (`Asia/Manila`).
- **Safe mark is 80%.** A subject counts as "safe" once the rolling average of its last 3 quizzes is ≥ 80%. Subjects below 80% get priority in the study picker. Safe subjects still come back at least once every 7 days so they don't fade.
- **Reminder times are set by you** in Settings. Morning Briefing, Workout Trigger, and Evening Check-In each have their own time and on/off toggle. Nothing is hard-coded.
- **Rerolls cost XP.** One reroll costs 50% of the swapped quest's full XP, and the cost doubles with each further reroll that day. You can't reroll Anchors, because they're the habit. XP can't drop below the floor of your current level (no de-leveling).

## Open Questions
- **Pay Yourself First %:** what share of each income should go to savings by default? (Suggested: 20%, editable.)
- **First Fund Gate:** is there a specific thing to save for first (exam/review fees, equipment), or start with an emergency fund?

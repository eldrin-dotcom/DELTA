# Spec: SYSTEM // 2027 — Milestone 1: Core Loop

> Source idea: [docs/ideas/system-2027.md](../ideas/system-2027.md). This spec covers **Milestone 1 only**.

## Assumptions (correct any of these before building starts)
1. **Package manager is npm.** pnpm isn't installed; Node v20.20.2 and npm 10.8.2 are.
2. **Next.js latest stable (App Router) + TypeScript strict + Tailwind CSS v4.** Follow whatever conventions the installed major version expects (e.g., `proxy.ts` vs `middleware.ts`, async `cookies()`), checked against the official docs at build time.
3. **A hosted Supabase project (free tier) that you create.** Migrations live as SQL files in `supabase/migrations/` and are applied through the Supabase SQL editor or the CLI. No local Docker stack.
4. **Auth is email + password with sign-ups disabled** once your single account exists. Magic links are unreliable in an installed PWA, because the link opens in Chrome instead of the app.
5. **No cron in M1.** "Day close" (streaks, misses, debuffs) and "daily issuance" run **lazily** on the first request of each day. Precise scheduling arrives with push notifications in M3.
6. **All game rules are pure TypeScript functions** in `src/lib/game/`, unit-tested with Vitest. The UI and database only call them.
7. **"Today" is always computed in `Asia/Manila`, and the day ends at midnight.** Server-side `new Date()` is never used to decide what day it is without the time helper.
8. **Deployment target is Vercel (Hobby)**, needed for HTTPS to install the PWA on Android. You create the account.

## Objective
Build an installable PWA that, each day, **issues a short set of quests** (4 Anchors + 2 Assigned), lets you complete each one in its **full or minimum version**, awards **XP to four stats** under daily caps, tracks **streaks with a forgive-once / punish-twice rule**, and shows everything on a **Status** screen. A **Quest Board** lets you see every quest, take extras, or **reroll** an assigned quest for an XP cost.

**User:** one person (you), on Android Chrome, used several times a day for seconds at a time.

**Out of scope for M1:** workout logger, protein/water/sleep trackers, Treasury, push notifications, Gates/subjects, Ledger, widget API, calendar, heatmap UI. These are later milestones. Their placeholders may appear as locked tabs.

## Game Rules (M1)

### Levels & XP
- XP to go from level `L` to `L+1`: `Math.floor(100 * Math.pow(L, 1.4))`. Everyone starts at level 1 with 0 XP.
- **Player level** comes from total XP. Each **stat level** (VIT, AURA, INT, CRAFT) comes from that stat's XP. Both use the same curve.
- **Minimum version** awards `Math.floor(xpFull / 2)` and counts as completed.
- **Stat daily cap:** at most **75 base XP per stat per day**. XP beyond the cap is recorded as `0` with reason `capped`, so the toast can say "VIT capped for today."
- **Weakest-stat bonus:** an Assigned quest belonging to the stat with the least XP over the last 7 days gets **+25% XP**. This still counts toward the cap.
- **Daily Clear:** all of today's Anchors + Assigned are completed (full or minimum). Extras don't count toward the Clear.
  - On Clear, a one-time **clear bonus** of 20% of the base XP earned so far today goes to **player XP only**. Anything completed after the Clear that day earns +20% player bonus (the **1.2× multiplier**).
  - No clear bonus while a **Debuff** is active.
- **Undo:** completing a quest can be undone the same day. This reverses its XP and recomputes the Clear state.

### Day Close (evaluated lazily for every unclosed past day, in order)
| Situation | Result |
|---|---|
| Day cleared | `streak += 1`. Every 7th consecutive clear earns a **Shield** (max 2). |
| Missed, Shield available | Shield consumed, day = `shielded`, streak kept (not incremented). |
| Missed, previous day *not* a miss | day = `warning`, streak **paused** (kept, not incremented). Warning banner shown. |
| Missed, previous day *was* a miss | day = `debuffed`, `streak = 0`, **Debuff** activated (only 1 active), and a **Redemption Quest** is issued. |
| Day with no app usage at all | Counts as a miss. |

- **Debuff effect:** red banner on Status and Quests, and no clear bonus/multiplier until the Redemption Quest is completed. Completing it clears the Debuff immediately.

### Daily Issuance (picker)
- **Anchors**: every unlocked anchor is issued daily. The first four are **Train (VIT)**, **Walk / Run (VIT)**, **Study Block (INT)**, and **AM Face Routine (AURA)**. Walk / Run is issued every day, including REST slots, since it's low-impact cardio. Together with Train it uses 60 of VIT's 75 daily cap.
- **Anchor unlock**: the next anchor in `unlock_order` unlocks once **10 of the 14 days** since the last unlock (or since Day 1) were cleared. Seeded order: Evening Posture Reset, then Protein Target, then Sleep 7h+.
- **Train rotation**: a 7-slot sequence, default `[D1, D2, REST, D3, D4, REST, REST]`.
  - A **training slot advances only when Train is completed** (full or minimum). Otherwise it repeats the next day.
  - **REST** slots advance automatically at day close and issue *Active Recovery* (1 easy push-up set + 20 band pull-aparts + 5 min mobility).
- **Assigned**: by default the **2** highest-scoring quests from the pool (count adjustable 1–3 in Settings). Score:
  - `+3` if due by cadence (e.g., shave every 2–3 days: due at 2 days, `+5` at 3 or more)
  - `+2` if it belongs to the weakest stat
  - `-2` if it was completed yesterday
  - Ties are broken by a **deterministic** hash of `(date, templateId)`, so reloading never reshuffles the day.
- Issuance is **idempotent**: one set per day, created on the first request of that day.

### Rerolls & Quest Board
- The Quest Board lists every active template not issued today. You can **take** any of them as an Extra.
- You can **reroll** an Assigned quest, replacing it with the next-best candidate.
  - Cost of the `n`th reroll today = `Math.floor(0.5 × xpFull × 2^(n-1))` of the quest being replaced.
  - Anchors can't be rerolled. If paying would drop you below the floor of your current player level, the reroll is **disabled** ("Insufficient XP").

## Seeded Quests
| Stat | Title | XP | Kind | Cadence | Minimum version |
|---|---|---|---|---|---|
| VIT | Train: today's split session (sets × reps per slot) | 40 | Anchor | rotation | 1 set per exercise |
| VIT | Active Recovery (2×10 push-ups, 2×15 pull-aparts, 2×15 squats) | 20 | Anchor (rest form) | rotation | 1×10 push-ups + 1×15 pull-aparts |
| VIT | Walk / Run (log km + time → 5–35 XP by distance & pace) | 5–35 | Anchor | daily | Short walk logged |
| VIT | Protein 100–120g | 25 | Pool → Anchor #2 | daily | 80g |
| VIT | Hydration 2.5L | 15 | Pool | daily | 1.5L |
| VIT | Sleep 7h+ | 20 | Pool → Anchor #3 | daily | 6h |
| AURA | AM Face Routine (cleanser, moisturizer, sunscreen) | 15 | Anchor | daily | sunscreen only |
| AURA | PM Night Serum | 10 | Pool | daily | cleanse only |
| AURA | Evening Posture Reset (2×15 pull-aparts + 60s wall angels) | 15 | Pool → Anchor #1 | daily | 1×15 pull-aparts |
| AURA | Clean Shave | 15 | Pool | every 2–3 days | — (full only) |
| INT | Study Block, 90 min distraction-free | 30 | Anchor | daily | 25 min |
| INT | Active Recall: 50-item practice quiz | 35 | Pool | daily | 20 items |
| CRAFT | Ship: commit / build / progress log | 40 | Pool | daily | 15-min progress note |
| CRAFT | Publish a build-in-public demo | 30 | Pool | every 7 days | draft the post |
| — | **Redemption:** 30 push-ups + 20 band pull-aparts | 0 (clears Debuff) | Special | on Debuff | — |

## Screens (M1)
- **Bottom nav**: Status · Quests · Train & Fuel (locked, "Unlocks in M2") · Settings.
- **Status**: player level, XP bar (`current / next` in monospace), 4-stat radar (Recharts), streak + shields + multiplier badge, Warning/Debuff banner.
- **Quests**: today's Anchors and Assigned (and Redemption if active). Each has **Full** / **Min** buttons and Undo. Also shows a Clear progress meter and a link to the Quest Board.
- **Quest Board**: every active template grouped by stat, with Take as Extra, and Reroll on Assigned rows showing the cost.
- **Settings**: Assigned count (1–3), Train sequence viewer, app version, sign out.
- **Feedback**: XP toast on every award ("+40 VIT", "capped", "clear bonus"), and a level-up modal for player-level gains.
- **Theme**: `#09090B` background, `#111114` surfaces, `#27272A` borders, ice-blue accent (`#7DD3FC`), monospace for all numbers.

## Tech Stack
Next.js (latest stable, App Router) · TypeScript (strict) · Tailwind CSS v4 · Lucide React · Recharts · `@supabase/supabase-js` + `@supabase/ssr` · Vitest. No other runtime dependencies without asking.

## Commands
```
Install:    npm install
Dev:        npm run dev
Build:      npm run build
Lint:       npm run lint
Typecheck:  npm run typecheck      # tsc --noEmit
Test:       npm test               # vitest run
Test watch: npm run test:watch
```

## Project Structure
```
src/app/(auth)/login/            → Email+password sign-in
src/app/(app)/layout.tsx         → Authenticated shell + bottom nav
src/app/(app)/status|quests|board|train|settings/
src/app/manifest.ts              → Web App Manifest
src/components/                  → UI components (client components marked explicitly)
src/lib/game/                    → PURE game rules (no I/O): levels, xp, dayClose, picker, reroll, time, seed
src/lib/game/__tests__/          → Vitest unit tests for every rule above
src/lib/supabase/                → server/browser client factories, session refresh
src/server/                      → Server Actions + data access (the only place that talks to Supabase)
supabase/migrations/             → SQL migrations (schema + RLS)
public/sw.js, public/icons/      → Service worker (offline shell) + PWA icons (incl. maskable)
docs/                            → ideas/, specs/
tasks/                           → plan.md, todo.md
```

## Data Model (M1)
- `quest_templates`: id, user_id, stat, title, full_desc, min_desc, xp_full, kind (`anchor|pool|rest|redemption`), cadence_days (null = daily), unlock_order, unlocked_at, active
- `daily_issues`: id, user_id, day (date), template_id, slot (`anchor|assigned|extra|redemption`), status (`pending|full|min`), completed_at. Unique `(user_id, day, template_id)`
- `xp_events` **(append-only ledger)**: id, user_id, day, stat (nullable = player only), amount (can be negative), reason (`quest_full|quest_min|capped|clear_bonus|multiplier|reroll_cost|undo`), issue_id
- `day_results`: user_id, day, outcome (`cleared|shielded|warning|debuffed`), streak_after, shields_after
- `player_state`: user_id, train_slot_index, debuff_active, assigned_count, last_closed_day
- **RLS on every table**: `user_id = auth.uid()`.

All totals and levels are **derived from `xp_events`**. Nothing stores "level" directly.

## Code Style
```ts
// src/lib/game/levels.ts — pure, named exports, explicit types, no I/O
export const xpToNext = (level: number): number =>
  Math.floor(100 * Math.pow(level, 1.4));

export function levelFromTotal(totalXp: number): { level: number; into: number; next: number } {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpToNext(level)) {
    remaining -= xpToNext(level);
    level += 1;
  }
  return { level, into: remaining, next: xpToNext(level) };
}
```
- `camelCase` functions/variables, `PascalCase` components/types, `kebab-case` file names for components, `snake_case` in SQL.
- Server Components by default. Add `"use client"` only for interactivity (buttons, toasts, Recharts).
- Validate every Server Action input (type guards or narrow manual checks; no new validation library without asking).

## Testing Strategy
- **Vitest unit tests (TDD)** for everything in `src/lib/game/`: level curve boundaries, min-version XP, caps, weakest-stat bonus, clear bonus/multiplier, reroll cost doubling and level-floor block, every Day Close row (including multi-day gaps and a first-day start), anchor unlock, train rotation (advance/pause/rest), deterministic picker, Manila midnight boundaries (23:59 vs 00:00 `+08:00`).
- Target: **100% branch coverage of `src/lib/game/`**. UI is verified manually.
- **Manual smoke checklist** at each checkpoint (in `tasks/todo.md`), with the final one run on a real Android phone.

## Boundaries
- **Always:** keep game rules pure and tested before wiring them to UI; compute days via the time helper; enable RLS on every new table; run `npm run typecheck && npm run lint && npm test` before each commit.
- **Ask first:** adding any dependency not listed above; changing game constants (XP values, caps, multipliers, unlock rule); schema changes outside a new migration file; anything that touches M2+ scope.
- **Never:** commit `.env*` or the Supabase service-role key; use the service-role key in client code; disable RLS; use device-local time for day logic; delete or skip failing tests to get green.

## Success Criteria
- [ ] `npm run build`, `typecheck`, `lint`, and `test` all pass; `src/lib/game/` has 100% branch coverage.
- [ ] After signing in on the first day, the Quests tab shows exactly 4 Anchors + 2 Assigned. Reloading doesn't change them.
- [ ] Completing a quest (Full or Min) shows a toast, updates the Status XP bar and radar, and can be undone.
- [ ] A stat stops gaining XP at 75/day and the toast says so.
- [ ] Completing all issued quests triggers the clear bonus once and shows the 1.2× badge.
- [ ] Simulated history (seeded `day_results`) produces correct Warning → Debuff → Redemption → cleared behavior.
- [ ] A reroll deducts the correct escalating cost and is disabled when it would drop the level.
- [ ] The app installs on Android Chrome as a standalone app (no browser bar, dark splash, maskable icon) from the Vercel URL, and the shell loads offline.

## Open Questions
- **Supabase project + Vercel account:** can you create both (free tiers)? I'll need the Supabase URL + anon key in `.env.local` (I'll never need or ask for your password).
- **Defaults to confirm:** 2 Assigned quests a day, the anchor unlock rule (10 of 14 days), and the train sequence `[D1, D2, REST, D3, D4, REST, REST]`.

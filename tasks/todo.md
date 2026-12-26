# TODO: Milestone 1 (Core Loop)

Spec: [docs/specs/m1-core-loop.md](../docs/specs/m1-core-loop.md) · Plan: [plan.md](plan.md)

## Phase 1: Foundation & Game Core

- [x] **T1: Scaffold app shell and theme** (M)
  - Acceptance: Next.js + TS strict + Tailwind v4 + ESLint + Vitest set up; theme tokens (`#09090B`, `#111114`, `#27272A`, ice-blue accent, mono numbers); authenticated-layout placeholder with 4-tab bottom nav (Train & Fuel locked); scripts `dev/build/lint/typecheck/test` exist.
  - Verify: `npm run build && npm run typecheck && npm run lint && npm test`; tabs navigate in `npm run dev`.
  - Files: `package.json`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/(app)/layout.tsx`, `src/components/bottom-nav.tsx`, `vitest.config.ts`

- [x] **T2: Levels, XP, caps, bonuses, reroll cost** (S, TDD)
  - Acceptance: `xpToNext`, `levelFromTotal`, `minXp`, `applyStatCap`, `weakestStatBonus`, `clearBonus`, `rerollCost`, `canAffordReroll` (level-floor rule) per spec.
  - Verify: `npm test -- levels xp reroll`; branch coverage 100%.
  - Files: `src/lib/game/levels.ts`, `src/lib/game/xp.ts`, `src/lib/game/reroll.ts`, `src/lib/game/__tests__/*`

- [x] **T3: Manila time helper + Day Close state machine** (M, TDD)
  - Acceptance: `dayKey(instant)` in `Asia/Manila` (midnight boundary); `closeDays(history, unclosedDays)` implements every Day Close row (cleared/shield/warning/debuff, 7-day shield earn, max 2, multi-day gaps, first day).
  - Verify: `npm test -- time dayClose`; includes 23:59:59 vs 00:00:00 `+08:00` cases.
  - Files: `src/lib/game/time.ts`, `src/lib/game/day-close.ts`, `src/lib/game/types.ts`, tests

- [x] **T4: Picker, train rotation, anchor unlocks** (M, TDD)
  - Acceptance: `issueDay(state, templates, history, day)` returns Anchors (+ rest form on REST slots) + N Assigned using the scoring rule and deterministic tie-break; `advanceTrain`; `checkAnchorUnlock` (10 of 14); seed template constants.
  - Verify: `npm test -- picker train unlock`; same inputs give the same output across runs.
  - Files: `src/lib/game/picker.ts`, `src/lib/game/train.ts`, `src/lib/game/unlock.ts`, `src/lib/game/seed.ts`, tests

### ✅ Checkpoint A: tests green, 100% game-core branch coverage, build clean, human review of rules

## Phase 2: Data & Auth

- [x] **T5: Supabase schema, RLS, typed clients** (M) *(migration & clients built; live apply awaits your Supabase project)*
  - Acceptance: migration creates `quest_templates`, `daily_issues`, `xp_events`, `day_results`, `player_state` with RLS `user_id = auth.uid()`; server/browser client factories; `.env.example`; `.env*` gitignored.
  - Verify: migration applies cleanly; anon request without a session returns 0 rows.
  - Files: `supabase/migrations/0001_core.sql`, `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `.env.example`, `.gitignore`

- [x] **T6: Email+password auth and protected routes** (M)
  - Acceptance: `/login` signs in; session refresh (proxy/middleware per installed Next version); unauthenticated access to `(app)` redirects to `/login`; sign out in Settings.
  - Verify: manual: sign in, refresh, sign out, direct URL while signed out redirects.
  - Files: `src/app/(auth)/login/page.tsx`, `src/server/auth.ts`, `src/proxy.ts` (or `middleware.ts`), `src/app/(app)/settings/page.tsx`

- [x] **T7: Seeding + lazy Day Close + daily issuance** (M)
  - Acceptance: first sign-in seeds templates and `player_state`; each request runs `ensureToday()`: close unclosed past days via `closeDays`, persist `day_results`, issue today via `issueDay` once (unique constraint guards races).
  - Verify: unit tests with an in-memory repo fake; manual: two rapid reloads create exactly one set.
  - Files: `src/server/ensure-today.ts`, `src/server/repo.ts`, `src/server/__tests__/ensure-today.test.ts`

### ✅ Checkpoint B: 6 quests issued once per day; RLS isolation verified

## Phase 3: Core Loop UI

- [x] **T8: Quests tab** (M)
  - Acceptance: lists Anchors / Assigned / Redemption; Full & Min buttons; Undo; writes `xp_events` through the game core (caps, bonus, multiplier); XP toasts; Clear meter.
  - Verify: manual: complete, undo, hit the VIT cap, trigger Clear once.
  - Files: `src/app/(app)/quests/page.tsx`, `src/components/quest-card.tsx`, `src/components/xp-toast.tsx`, `src/server/actions/quests.ts`

- [x] **T9: Status tab** (M)
  - Acceptance: player level + XP bar (mono), 4-stat radar, streak/shields/1.2× badge, Warning/Debuff banner, level-up modal on player-level gain.
  - Verify: manual against seeded `xp_events`; numbers match `levelFromTotal`.
  - Files: `src/app/(app)/status/page.tsx`, `src/components/stat-radar.tsx`, `src/components/status-banner.tsx`, `src/components/level-up-modal.tsx`

- [x] **T10: Quest Board + rerolls** (M)
  - Acceptance: all active non-issued templates grouped by stat; Take as Extra; Reroll on Assigned with escalating cost; disabled with "Insufficient XP" at the level floor; Redemption clears the Debuff.
  - Verify: unit test for the reroll action's guard; manual: 2 rerolls cost 50% then 100%.
  - Files: `src/app/(app)/board/page.tsx`, `src/components/board-row.tsx`, `src/server/actions/board.ts`

### ✅ Checkpoint C: one full day played end-to-end; simulated Warning→Debuff→Redemption works

## Phase 4: Ship

- [x] **T11: Manifest, icons, service worker** (S)
  - Acceptance: `manifest.ts` (`standalone`, dark theme/background, 192/512 + maskable icons); `public/sw.js` caches the app shell; registered on the client.
  - Verify: Chrome DevTools → Application: manifest valid, SW active, offline reload shows the shell.
  - Files: `src/app/manifest.ts`, `public/icons/*`, `public/sw.js`, `src/components/sw-register.tsx`

- [ ] **T12: Deploy + Android install** (S) *(needs your Vercel account)*
  - Acceptance: Vercel deploy with env vars; installs on Android as a standalone app.
  - Verify: Android smoke checklist below.

### ✅ Checkpoint D: Android Smoke Checklist
- [ ] Install from Chrome → opens without browser bar, dark splash, icon not cropped
- [ ] Sign in persists after closing and reopening the app
- [ ] Today shows 4 Anchors + 2 Assigned; reopening doesn't reshuffle
- [ ] Complete Full and Min, undo one → XP bar and radar update correctly
- [ ] Clear the day → bonus toast + 1.2× badge
- [ ] Airplane mode → app shell still opens
- [ ] **Start 7-day usage before M2**

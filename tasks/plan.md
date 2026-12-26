# Implementation Plan: SYSTEM // 2027 — Milestone 1 (Core Loop)

Spec: [docs/specs/m1-core-loop.md](../docs/specs/m1-core-loop.md)

## Overview
Build an installable Next.js PWA where the System issues 4 Anchors + 2 Assigned quests a day and awards XP to four stats under daily caps. It tracks streaks with a forgive-once / punish-twice rule and shows everything on a Status screen. Game rules come first, as pure, fully tested functions, then the database and auth, then the UI loop, and finally PWA install and deploy.

## Architecture Decisions
- **Pure game core (`src/lib/game/`)**: every rule (levels, caps, Day Close, picker, rerolls, time) is a deterministic function tested with Vitest. The UI and database layers stay thin, and the rules can be changed safely.
- **Append-only XP ledger (`xp_events`)**: levels and totals are derived, never stored. Undo becomes a reversing entry, and history can't be corrupted.
- **Lazy day processing instead of cron**: the first request of a day closes all unclosed past days, in order, then issues today's quests idempotently. This avoids a scheduler until M3 needs one.
- **Deterministic picker**: tie-breaks hash `(day, templateId)`, so reloads never reshuffle the day.
- **Server Actions + RLS**: all writes go through validated Server Actions using the user's session. RLS (`user_id = auth.uid()`) is the backstop.
- **Asia/Manila time helper**: one module converts instants to day keys. Nothing else decides what "today" is.

## Dependency Graph
```
Scaffold + theme (T1)
  └─ Game core: levels/xp (T2) ─┐
  └─ Game core: time + dayClose (T3) ─┼─ Game core: picker + unlocks (T4)
                                  │
Supabase schema + RLS (T5) ── Auth (T6) ── Issuance service (T7)
                                              ├─ Quests tab (T8)
                                              ├─ Status tab (T9)
                                              └─ Quest Board + rerolls (T10)
PWA manifest + SW + icons (T11) ── Deploy + Android install (T12)
```
T2–T4 (pure logic) can run in parallel with T5–T6 once T1 is done. T11 depends only on T1.

## Task List

### Phase 1: Foundation & Game Core
- [x] T1: Scaffold app shell and theme
- [x] T2: Levels, XP, caps, bonuses, reroll cost (pure + tests)
- [x] T3: Manila time helper + Day Close state machine (pure + tests)
- [x] T4: Picker, train rotation, anchor unlocks (pure + tests)

### Checkpoint A: Game core
- [x] `npm test` green, 100% branch coverage on `src/lib/game/`
- [x] `npm run build && npm run typecheck && npm run lint` clean
- [x] Human review of rule behavior (read the test names as a rulebook)

### Phase 2: Data & Auth
- [x] T5: Supabase schema, RLS, typed clients, env template
- [x] T6: Email+password auth, session refresh, protected routes
- [x] T7: Seeding + lazy Day Close + idempotent daily issuance

### Checkpoint B: Data
- [ ] Sign in → today's 6 quests exist in DB; reload issues nothing new
- [ ] A second (test) user can't read the first user's rows (RLS check)

### Phase 3: Core Loop UI
- [x] T8: Quests tab: complete Full/Min, undo, toasts, Clear meter
- [x] T9: Status tab: level, XP bar, radar, streak/shields/multiplier, banners, level-up modal
- [x] T10: Quest Board: take Extras, reroll with escalating XP cost, Redemption quest

### Checkpoint C: Loop
- [ ] Full day played end-to-end on desktop: issue → complete → Clear bonus → Status updates
- [ ] Simulated history yields Warning → Debuff → Redemption → cleared

### Phase 4: Ship
- [x] T11: Manifest, maskable icons, minimal service worker (offline shell)
- [ ] T12: Deploy to Vercel, install on Android, run the smoke checklist

### Checkpoint D: M1 Complete
- [ ] All spec Success Criteria checked
- [ ] Start the **7-day usage rule** before starting M2

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Supabase / Vercel accounts need your action | High (blocks T5, T12) | Ask early. T1–T4 need no accounts, so work continues meanwhile |
| Day Close edge cases (gaps, first day, midnight) | High | Exhaustive unit tests in T3, with fixed `+08:00` instants |
| Next.js major-version API changes (`proxy.ts`, async request APIs) | Med | Check the official docs for the installed version before T6 |
| `npm install` needs network | Low | Run installs outside the sandbox, keep everything else sandboxed |
| Recharts SSR / hydration issues | Low | Radar is a client component, loaded only on Status |
| Android install criteria / maskable icon cropping | Med | Validate with Chrome DevTools "Application → Manifest" before deploying |

## Open Questions
- Supabase project + Vercel account ready? (needed at T5 / T12)
- Confirm defaults: 2 Assigned/day, anchor unlock 10-of-14, train sequence `[D1, D2, REST, D3, D4, REST, REST]`

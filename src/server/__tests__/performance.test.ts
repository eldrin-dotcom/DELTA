import { describe, expect, it } from "vitest";
import { ensureToday } from "@/server/ensure-today";
import { getOverviewData } from "@/server/game-service";
import type { GameRepo } from "@/server/repo";
import { InMemoryGameRepo } from "@/server/__tests__/in-memory-repo";

/**
 * Wraps a GameRepo so every method yields one macrotask/microtask boundary
 * and counts how many sequential network "waves" occur.
 * Concurrent calls fired via Promise.all share a single wave.
 */
function createWaveCountingRepo(inner: GameRepo) {
  let inFlight = 0;
  let waves = 0;
  let totalCalls = 0;

  function wrap<TArgs extends unknown[], TResult>(
    fn: (...args: TArgs) => Promise<TResult>,
  ) {
    return async (...args: TArgs): Promise<TResult> => {
      totalCalls += 1;
      if (inFlight === 0) {
        waves += 1;
      }
      inFlight += 1;
      try {
        await new Promise((resolve) => setTimeout(resolve, 1));
        return await fn(...args);
      } finally {
        inFlight -= 1;
      }
    };
  }

  const repo: GameRepo = {
    getPlayerState: wrap(() => inner.getPlayerState()),
    upsertPlayerState: wrap((s) => inner.upsertPlayerState(s)),
    seedTemplates: wrap((t) => inner.seedTemplates(t)),
    listTemplates: wrap(() => inner.listTemplates()),
    promoteTemplateToAnchor: wrap((id, d) => inner.promoteTemplateToAnchor(id, d)),
    getEarliestIssueDay: wrap(() => inner.getEarliestIssueDay()),
    listIssuesByDays: wrap((days) => inner.listIssuesByDays(days)),
    listCompletedIssuesBefore: wrap((day) => inner.listCompletedIssuesBefore(day)),
    insertIssuesIdempotent: wrap((day, issues) =>
      inner.insertIssuesIdempotent(day, issues),
    ),
    updateIssueStatus: wrap((id, st, at, meta) => inner.updateIssueStatus(id, st, at, meta)),
    replaceIssueTemplate: wrap((id, tpl) => inner.replaceIssueTemplate(id, tpl)),
    getLatestDayResult: wrap(() => inner.getLatestDayResult()),
    listDayResultsSince: wrap((d) => inner.listDayResultsSince(d)),
    upsertDayResults: wrap((r) => inner.upsertDayResults(r)),
    listXpEvents: wrap(() => inner.listXpEvents()),
    listXpEventsByDay: wrap((d) => inner.listXpEventsByDay(d)),
    listXpEventsRange: wrap((s, e) => inner.listXpEventsRange(s, e)),
    insertXpEvents: wrap((ev) => inner.insertXpEvents(ev)),
  };

  return {
    repo,
    reset() {
      waves = 0;
      totalCalls = 0;
    },
    getStats() {
      return { waves, totalCalls };
    },
  };
}

describe("tab navigation latency regression guard", () => {
  it("loads warm-day getOverviewData in a single parallel DB round-trip wave", async () => {
    const base = new InMemoryGameRepo();
    const day1 = new Date("2027-01-01T02:00:00Z");
    // Prime Day 1 once
    await ensureToday(base, day1);

    const instrumented = createWaveCountingRepo(base);
    await getOverviewData(instrumented.repo, day1);

    const { waves, totalCalls } = instrumented.getStats();
    // Must execute all warm-day reads in ONE parallel wave (not 7 sequential RTTs)
    expect(waves).toBeLessThanOrEqual(1);
    // Must not duplicate xp_events or day_results queries
    expect(totalCalls).toBeLessThanOrEqual(5);
  });

  it("loads warm-day ensureToday (Settings) in a single parallel DB round-trip wave", async () => {
    const base = new InMemoryGameRepo();
    const day1 = new Date("2027-01-01T02:00:00Z");
    await ensureToday(base, day1);

    const instrumented = createWaveCountingRepo(base);
    await ensureToday(instrumented.repo, day1);

    const { waves } = instrumented.getStats();
    expect(waves).toBeLessThanOrEqual(1);
  });
});

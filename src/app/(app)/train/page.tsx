import { Lock } from "lucide-react";

export default function TrainPage() {
  return (
    <section className="space-y-4">
      <div className="border-b border-border pb-3">
        <h1 className="text-lg font-semibold tracking-tight text-text-primary">
          Train &amp; Fuel
        </h1>
        <p className="mt-1 text-xs text-text-secondary">
          4-day calisthenics split, protein/water presets, sleep, and Treasury.
        </p>
      </div>

      <div
        role="status"
        className="flex flex-col items-center justify-center rounded-md border border-border bg-surface px-6 py-12 text-center"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface-elevated text-text-muted">
          <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-mono-num text-xs font-semibold tracking-[0.18em] text-text-primary uppercase">
          Unlocks in M2
        </h2>
        <p className="mt-2 max-w-xs text-xs leading-relaxed text-text-secondary">
          Complete 7 days on the Milestone 1 core loop before unlocking the workout logger,
          fuel counters, and daily Treasury log.
        </p>
      </div>
    </section>
  );
}

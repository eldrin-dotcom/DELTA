import { LogOut } from "lucide-react";
import { TRAIN_SEQUENCE, currentTrainSlot, trainSlotLabel } from "@/lib/game/train";
import { signOutAction } from "@/server/auth";
import { updateAssignedCountAction } from "@/server/actions/settings";
import { ensureToday } from "@/server/ensure-today";
import { createSupabaseGameRepo } from "@/server/repo";
import { requireAuthenticatedUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { supabase, user } = await requireAuthenticatedUser();
  const repo = createSupabaseGameRepo(supabase, user.id);
  const { state, today } = await ensureToday(repo);
  const activeSlot = currentTrainSlot(state.trainSlotIndex);

  return (
    <section className="space-y-5">
      <div className="border-b border-border pb-3">
        <h1 className="text-lg font-semibold tracking-tight text-text-primary">Settings</h1>
        <p className="mt-1 text-xs text-text-secondary">
          System configuration, training rotation, and session.
        </p>
      </div>

      {/* Assigned Quests per Day */}
      <div className="rounded-md border border-border bg-surface p-4">
        <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
          Daily Assigned Quests
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Rotating pool quests issued alongside your daily Anchors. Applies starting next
          issuance.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((count) => {
            const selected = state.assignedCount === count;
            return (
              <form key={count} action={updateAssignedCountAction}>
                <input type="hidden" name="assignedCount" value={count} />
                <button
                  type="submit"
                  aria-pressed={selected}
                  className={`w-full rounded-sm border py-2.5 font-mono-num text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    selected
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border bg-bg text-text-secondary hover:border-text-muted hover:text-text-primary"
                  }`}
                >
                  {count} / DAY
                </button>
              </form>
            );
          })}
        </div>
      </div>

      {/* Train Sequence Viewer */}
      <div className="rounded-md border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-mono-num text-[11px] font-semibold tracking-[0.16em] text-text-secondary uppercase">
            Train Rotation
          </h2>
          <span className="font-mono-num text-[11px] text-accent">
            SLOT {state.trainSlotIndex + 1} / {TRAIN_SEQUENCE.length}
          </span>
        </div>
        <p className="mt-1 text-xs text-text-primary">{trainSlotLabel(activeSlot)}</p>
        <p className="mt-0.5 text-[11px] text-text-muted">
          Training slots advance only when completed; rest slots advance automatically at
          midnight (Asia/Manila).
        </p>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {TRAIN_SEQUENCE.map((slot, idx) => {
            const isCurrent = idx === state.trainSlotIndex;
            const isRest = slot === "REST";
            return (
              <div
                key={`${slot}-${idx}`}
                className={`flex flex-col items-center justify-center rounded-sm border py-2 font-mono-num text-[10px] font-semibold ${
                  isCurrent
                    ? "border-accent bg-accent/15 text-accent"
                    : isRest
                      ? "border-border-subtle bg-bg text-text-muted"
                      : "border-border bg-bg text-text-secondary"
                }`}
              >
                <span>{slot}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Session & Version */}
      <div className="space-y-3 rounded-md border border-border bg-surface p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-muted">Account</span>
          <span className="font-mono-num text-text-primary">{user.email}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-muted">System Day (Asia/Manila)</span>
          <span className="font-mono-num text-text-primary">{today}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-text-muted">Version</span>
          <span className="font-mono-num text-text-secondary">0.1.0 · M1 Core</span>
        </div>

        <form action={signOutAction} className="pt-2">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-sm border border-border bg-bg px-4 py-2.5 font-mono-num text-xs font-medium tracking-wider text-text-secondary uppercase transition-colors hover:border-danger/50 hover:text-danger focus-visible:outline-2 focus-visible:outline-accent"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </form>
      </div>
    </section>
  );
}

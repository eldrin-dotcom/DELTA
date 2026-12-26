import { AlertTriangle, ShieldAlert, Unlock } from "lucide-react";

interface StatusBannerProps {
  debuffActive: boolean;
  warningActive: boolean;
  streak: number;
  newlyUnlockedTitle?: string | null;
}

export function StatusBanner({
  debuffActive,
  warningActive,
  streak,
  newlyUnlockedTitle,
}: StatusBannerProps) {
  if (!debuffActive && !warningActive && !newlyUnlockedTitle) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {debuffActive && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-danger/50 bg-danger/10 p-3.5"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-mono-num text-xs font-semibold tracking-wider text-danger uppercase">
              Debuff Active
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
              Two consecutive misses reset your streak and locked the 1.2× Clear Bonus.
              Complete your Redemption Quest to lift it immediately.
            </p>
          </div>
        </div>
      )}

      {!debuffActive && warningActive && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-warning/50 bg-warning/10 p-3.5"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-mono-num text-xs font-semibold tracking-wider text-warning uppercase">
              Streak Warning
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
              Yesterday was missed. Your {streak}-day streak is paused — clear today&apos;s
              quests to resume it and avoid a Debuff.
            </p>
          </div>
        </div>
      )}

      {newlyUnlockedTitle && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-accent/50 bg-accent/10 p-3.5"
        >
          <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-mono-num text-xs font-semibold tracking-wider text-accent uppercase">
              Anchor Unlocked
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
              10 of 14 days cleared —{" "}
              <span className="font-medium text-text-primary">{newlyUnlockedTitle}</span>{" "}
              has been promoted to your daily Anchors.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

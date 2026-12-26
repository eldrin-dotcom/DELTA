"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Sparkles, X } from "lucide-react";
import type { LevelUpPayload, ToastPayload } from "@/server/game-service";

interface ActiveToast extends ToastPayload {
  id: number;
}

interface FeedbackContextValue {
  showToast: (payload: ToastPayload) => void;
  showLevelUp: (payload: LevelUpPayload) => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used inside FeedbackProvider");
  }
  return ctx;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpPayload | null>(null);
  const nextIdRef = useRef(1);
  const closeModalBtnRef = useRef<HTMLButtonElement>(null);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (payload: ToastPayload) => {
      const id = nextIdRef.current;
      nextIdRef.current += 1;
      setToasts((prev) => [...prev.slice(-2), { ...payload, id }]);
      window.setTimeout(() => dismissToast(id), 3400);
    },
    [dismissToast],
  );

  const showLevelUp = useCallback((payload: LevelUpPayload) => {
    setLevelUp(payload);
  }, []);

  useEffect(() => {
    if (!levelUp) return;
    closeModalBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLevelUp(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [levelUp]);

  return (
    <FeedbackContext.Provider value={{ showToast, showLevelUp }}>
      {children}

      {/* XP Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-0 bottom-18 left-0 z-40 mx-auto flex max-w-md flex-col gap-2 px-4"
      >
        {toasts.map((toast) => {
          const borderClass =
            toast.variant === "success"
              ? "border-success/60 text-success"
              : toast.variant === "warning"
                ? "border-warning/60 text-warning"
                : toast.variant === "accent"
                  ? "border-accent/60 text-accent"
                  : "border-border text-text-secondary";

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-md border bg-surface/95 px-3.5 py-2.5 shadow-lg backdrop-blur-sm ${borderClass}`}
            >
              <div className="min-w-0">
                <p className="font-mono-num text-xs font-semibold tracking-wider uppercase">
                  {toast.title}
                </p>
                {toast.detail && (
                  <p className="mt-0.5 text-[11px] text-text-secondary">{toast.detail}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="rounded-xs p-0.5 text-text-muted hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Level-Up Modal */}
      {levelUp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-up-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/85 px-5 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-md border border-accent/60 bg-surface p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-accent/40 bg-accent/10 text-accent">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-4 font-mono-num text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
              System Notification
            </p>
            <h2
              id="level-up-title"
              className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-text-primary"
            >
              LEVEL UP
            </h2>
            <p className="mt-3 font-mono-num text-base font-semibold text-text-secondary">
              LV.{levelUp.from}{" "}
              <span className="text-accent" aria-hidden="true">
                →
              </span>{" "}
              <span className="text-text-primary">LV.{levelUp.to}</span>
            </p>
            <p className="mt-2 text-xs text-text-muted">
              New level floor locked. Keep stacking daily clears.
            </p>
            <button
              ref={closeModalBtnRef}
              type="button"
              onClick={() => setLevelUp(null)}
              className="mt-6 w-full rounded-sm border border-accent/60 bg-accent/15 px-4 py-2.5 font-mono-num text-xs font-semibold tracking-[0.16em] text-accent uppercase transition-colors hover:bg-accent/25 focus-visible:outline-2 focus-visible:outline-accent"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

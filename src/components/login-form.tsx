"use client";

import { useActionState } from "react";
import { signInAction, type LoginActionState } from "@/server/auth";

const INITIAL_STATE: LoginActionState = { error: null };

export function LoginForm({ disabled }: { disabled: boolean }) {
  const [state, formAction, isPending] = useActionState(signInAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block font-mono-num text-[11px] font-medium tracking-wider text-text-secondary uppercase"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={disabled || isPending}
          placeholder="player@system.local"
          className="w-full rounded-sm border border-border bg-bg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none disabled:opacity-50"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block font-mono-num text-[11px] font-medium tracking-wider text-text-secondary uppercase"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={disabled || isPending}
          placeholder="••••••••••••"
          className="w-full rounded-sm border border-border bg-bg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none disabled:opacity-50"
        />
      </div>

      {state.error && (
        <div
          role="alert"
          className="rounded-sm border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {state.error}
        </div>
      )}

      <button
        type="submit"
        disabled={disabled || isPending}
        className="w-full rounded-sm border border-accent/60 bg-accent/15 px-4 py-2.5 font-mono-num text-xs font-semibold tracking-[0.16em] text-accent uppercase transition-colors hover:bg-accent/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isPending ? "Authenticating..." : "Enter System"}
      </button>
    </form>
  );
}

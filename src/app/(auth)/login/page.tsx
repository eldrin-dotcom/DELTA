import { LoginForm } from "@/components/login-form";
import { getSupabaseEnv } from "@/lib/supabase/env";

export default function LoginPage() {
  const isConfigured = getSupabaseEnv() !== null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-bg px-5 py-12">
      <div className="rounded-md border border-border bg-surface p-6">
        <div className="mb-6 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-accent" aria-hidden="true" />
            <span className="font-mono-num text-xs font-semibold tracking-[0.2em] text-text-primary uppercase">
              SYSTEM // 2027
            </span>
          </div>
          <h1 className="mt-3 text-lg font-semibold tracking-tight text-text-primary">
            Player Sign-In
          </h1>
          <p className="mt-1 text-xs text-text-secondary">
            Single-player session. Email and password required.
          </p>
        </div>

        {!isConfigured && (
          <div
            role="status"
            className="mb-5 space-y-2 rounded-sm border border-warning/40 bg-warning/10 p-3 text-xs text-warning"
          >
            <p className="font-mono-num font-semibold tracking-wider uppercase">
              Supabase Setup Required
            </p>
            <p className="leading-relaxed text-text-secondary">
              Copy <code className="font-mono-num text-text-primary">.env.example</code> to{" "}
              <code className="font-mono-num text-text-primary">.env.local</code>, add your
              Supabase URL and anon key, run{" "}
              <code className="font-mono-num text-text-primary">
                supabase/migrations/0001_core.sql
              </code>
              , and create your user in Supabase Auth.
            </p>
          </div>
        )}

        <LoginForm disabled={!isConfigured} />
      </div>
    </main>
  );
}

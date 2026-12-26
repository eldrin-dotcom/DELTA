import { BottomNav } from "@/components/bottom-nav";
import { FeedbackProvider } from "@/components/feedback-provider";

export default function AppShellLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <FeedbackProvider>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-bg/95 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-accent" aria-hidden="true" />
            <span className="font-mono-num text-xs font-semibold tracking-[0.2em] text-text-primary uppercase">
              SYSTEM // 2027
            </span>
          </div>
          <span className="font-mono-num text-[11px] tracking-wider text-text-muted uppercase">
            M1 · CORE
          </span>
        </header>

        <main className="flex-1 px-4 pt-4 pb-24">{children}</main>

        <BottomNav />
      </div>
    </FeedbackProvider>
  );
}

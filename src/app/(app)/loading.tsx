export default function AppRouteLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading view"
      className="space-y-4 animate-pulse"
    >
      <div className="border-b border-border pb-3">
        <div className="h-3 w-28 rounded-xs bg-surface-elevated" />
        <div className="mt-2 h-6 w-40 rounded-xs bg-surface-elevated" />
      </div>

      <div className="h-24 rounded-md border border-border bg-surface" />

      <div className="space-y-2.5">
        <div className="h-3 w-24 rounded-xs bg-surface-elevated" />
        <div className="h-28 rounded-md border border-border bg-surface" />
        <div className="h-28 rounded-md border border-border bg-surface" />
        <div className="h-28 rounded-md border border-border bg-surface" />
      </div>
    </section>
  );
}

/** Placeholder shown while a site page's data loads: a heading and a few lines, softly pulsing. */
export function LoadingState() {
  return (
    <div role="status" className="py-2">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-7 w-2/5 rounded-md bg-surface-2" />
        <div className="h-4 w-4/5 rounded bg-surface-2" />
        <div className="h-4 w-3/5 rounded bg-surface-2" />
        <div className="mt-8 h-24 w-full rounded-lg bg-surface-2" />
      </div>
    </div>
  );
}

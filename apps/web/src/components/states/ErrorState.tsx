import { Button } from "@/components/ui/Button";

/**
 * What a page shows when rendering it failed. `digest` is the reference Next.js logs on the
 * server for that error; showing it lets a learner quote it in a bug report.
 */
export function ErrorState({ onRetry, digest }: { onRetry: () => void; digest?: string }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-start py-16">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-fg">Something went wrong</h1>
      <p className="mt-3 text-muted">
        This page couldn&apos;t load. Try again; if it keeps happening, the server may be waking up, which takes about a minute.
      </p>
      {digest ? <p className="mt-3 font-mono text-xs text-subtle">Reference: {digest}</p> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
        <Button href="/" variant="secondary">
          Go home
        </Button>
      </div>
    </section>
  );
}

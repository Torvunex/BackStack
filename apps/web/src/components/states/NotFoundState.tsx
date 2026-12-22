import { Button } from "@/components/ui/Button";

/** What an unknown address shows: on its own at the top level, inside the sidebar layout for site pages. */
export function NotFoundState() {
  return (
    <section className="mx-auto flex max-w-md flex-col items-start py-16">
      <p className="font-mono text-sm text-subtle">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-fg">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-muted">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/" variant="primary">
          Go home
        </Button>
        <Button href="/learn" variant="secondary">
          Browse lessons
        </Button>
      </div>
    </section>
  );
}

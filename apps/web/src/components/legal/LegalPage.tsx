import type { ReactNode } from "react";

/** Shared frame for the privacy policy and the terms: a title, the date it last changed, readable text. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="max-w-2xl pb-16 text-[15px] leading-7 text-muted [&_a]:text-fg [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:font-medium [&_strong]:text-fg [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <h1 className="text-3xl font-semibold tracking-[-0.02em] text-fg">{title}</h1>
      <p className="text-sm text-subtle">Last updated {updated}</p>
      {children}
    </article>
  );
}

"use client";

import { usePreferences } from "@/components/providers/AppPreferencesProvider";

export default function HomePage() {
  const { t } = usePreferences();

  return (
    <section className="mx-auto max-w-5xl px-4 py-20">
      <div className="rounded-lg border border-border bg-surface p-8 md:p-12">
        <p className="font-mono text-xs tracking-widest text-muted">
          {t.hero.badge}
        </p>

        <h1 className="mt-4 text-3xl font-bold tracking-tight md:text-5xl">
          {t.hero.title}
        </h1>

        <p className="mt-4 max-w-2xl text-base text-muted md:text-lg">
          {t.hero.subtitle}
        </p>

        {/* Action Button Palette Preview: Blue, Green, Red */}
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="cursor-pointer rounded bg-action-blue px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            {t.hero.startLearning}
          </button>

          <button className="cursor-pointer rounded bg-action-green px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            {t.hero.tryChallenge}
          </button>

          <button className="cursor-pointer rounded bg-action-red px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            {t.hero.resetDemo}
          </button>
        </div>
      </div>
    </section>
  );
}
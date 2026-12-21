"use client";

import { useEffect, useState } from "react";
import type { LessonHeading } from "@/lib/lessonHeadings";
import { t, type Lang } from "@/lib/i18n";

/** The lesson's headings beside the text; the one being read is marked. */
export function OnThisPage({ lang, headings }: { lang: Lang; headings: LessonHeading[] }) {
  const [shown, setShown] = useState(headings);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    // Track lessons can name a heading that only the other language shows: drop those.
    const present = headings.filter((h) => document.getElementById(h.id));
    setShown(present);
    const els = present.map((h) => document.getElementById(h.id)!);
    if (els.length === 0) return;
    const pick = () => {
      // The last heading above the top quarter of the window is the one being read.
      const line = window.innerHeight * 0.25;
      let current = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      setActive(current);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [headings]);

  if (shown.length < 2) return null;
  return (
    <nav aria-label={t(lang, "lesson.onThisPage")} className="sticky top-24 text-[13px]">
      <p className="mb-2 font-medium text-fg">{t(lang, "lesson.onThisPage")}</p>
      <ol className="border-l border-border">
        {shown.map((h) => {
          const current = h.id === active;
          return (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                aria-current={current ? "location" : undefined}
                className={`ring-focus -ml-px block border-l-2 py-1 leading-snug transition-colors ${h.depth === 3 ? "pl-6" : "pl-3"} ${
                  current ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg"
                }`}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

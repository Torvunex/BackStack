import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { CompleteButton } from "./CompleteButton";

interface Props {
  lang: Lang;
  slug: string;
  signedIn: boolean;
  completed: boolean;
}

export function CompleteControl({ lang, slug, signedIn, completed }: Props) {
  if (!signedIn) {
    return (
      <div className="flex items-center gap-3">
        <button type="button" disabled className="cursor-not-allowed rounded bg-neutral-300 px-4 py-2 text-sm font-medium text-neutral-600 dark:bg-neutral-700 dark:text-neutral-400">
          {t(lang, "lesson.complete")}
        </button>
        <Link href={`/login?next=${encodeURIComponent(`/learn/${slug}`)}`} className="text-sm underline">
          {t(lang, "lesson.signInToComplete")}
        </Link>
      </div>
    );
  }
  if (completed) {
    return <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">✓ {t(lang, "lesson.completed")}</p>;
  }
  return <CompleteButton lang={lang} slug={slug} />;
}

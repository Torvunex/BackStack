import { challenges } from "@backstack/challenges";
import { communityUrl } from "@/lib/community";
import { courseStats } from "@/lib/courseStats";
import { listLessons } from "@/lib/content";
import { t } from "@/lib/i18n";
import { heroAction } from "@/lib/landing";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { taskDemo } from "@/lib/taskDemo";
import { Hero } from "@/components/landing/Hero";
import { HomeNav } from "@/components/landing/HomeNav";
import { LandingView } from "@/components/landing/LandingView";
import { RollingWindows } from "@/components/landing/RollingWindows";
import { ScenarioWindow } from "@/components/landing/ScenarioWindow";
import { TaskCards } from "@/components/landing/TaskCards";

/** The home page. It has its own thin nav instead of the sidebar every other page uses. */
export default async function Home() {
  const [{ lang, theme }, session, lessons, stats] = await Promise.all([getPrefs(), getSession(), listLessons(), courseStats()]);
  // Progress only exists for a signed-in visitor; skip the request otherwise.
  const progress = session.status === "signedIn" ? await getProgress() : null;
  const action = heroAction(session, progress, lessons);
  // Signed-in visitors see their own next step ("Continue: …"); everyone else "Start learning".
  const actionLabel = session.status === "signedIn" && progress ? t(lang, action.key, action.params) : "Start learning";
  // The real challenges feed the task cards; challenge 03 is the one the scenario window solves.
  const tasks = challenges.map((c) => ({ slug: c.slug, title: c.title, lessonTitle: c.lesson.title, demo: taskDemo(c) }));
  const solved = challenges.find((c) => c.slug === "03-validate-input") ?? challenges[0];
  const solve = { slug: solved.slug, checks: solved.steps.map((st) => st.name) };
  return (
    <>
      <HomeNav lang={lang} theme={theme} session={session} />
      <main>
        <Hero action={action} actionLabel={actionLabel} />
        <RollingWindows stats={stats} />
        <TaskCards tasks={tasks} />
        <ScenarioWindow solve={solve} />
        {/* The older sections stay until their new versions are built (see the landing v2 design). */}
        <div className="mx-auto max-w-5xl px-4 md:px-8">
          <LandingView lang={lang} session={session} progress={progress} lessons={lessons} community={communityUrl()} showHero={false} />
        </div>
      </main>
    </>
  );
}

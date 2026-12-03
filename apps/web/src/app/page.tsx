import Link from "next/link";
import { getPrefs } from "@/lib/prefsServer";
import { t } from "@/lib/i18n";

export default async function Home() {
  const { lang } = await getPrefs();
  return (
    <section>
      <h1 className="text-3xl font-bold">{t(lang, "home.title")}</h1>
      <p className="mt-3 max-w-prose text-neutral-600 dark:text-neutral-400">{t(lang, "home.subtitle")}</p>
      <Link href="/learn" className="mt-6 inline-block rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700">
        {t(lang, "home.cta")}
      </Link>
    </section>
  );
}

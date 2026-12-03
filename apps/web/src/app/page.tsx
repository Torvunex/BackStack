import { cookies } from "next/headers";
import { LANG_COOKIE, parseLang, t } from "@/lib/i18n";

export default async function Home() {
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <section>
      <h1 className="text-3xl font-bold">{t(lang, "home.title")}</h1>
      <p className="mt-3 max-w-prose text-neutral-600 dark:text-neutral-400">{t(lang, "home.subtitle")}</p>
    </section>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest, safeNext, type ApiUser } from "@/lib/api";
import { applyPrefCookies } from "@/lib/prefs";
import { parseLang, parseTheme, t, type Lang } from "@/lib/i18n";

export function AuthForm({ lang, mode, next }: { lang: Lang; mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const register = mode === "register";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const body = register
      ? {
          email: form.get("email"),
          password: form.get("password"),
          displayName: form.get("displayName"),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }
      : { email: form.get("email"), password: form.get("password") };
    const res = await apiRequest<{ user: ApiUser }>(`/api/v1/auth/${mode}`, { method: "POST", body }).catch(() => null);
    setBusy(false);
    if (!res) return setError(t(lang, "auth.error.generic"));
    if (res.status === 401) return setError(t(lang, "auth.error.invalid"));
    if (res.status === 409) return setError(t(lang, "auth.error.duplicate"));
    if (res.status === 400) return setError(t(lang, "auth.error.input"));
    if (res.status === 429) return setError(t(lang, "auth.error.rate"));
    if (!res.ok || !res.data) return setError(t(lang, "auth.error.generic"));
    // A returning user's saved language and theme win over this browser's defaults.
    if (!register) applyPrefCookies({ language: parseLang(res.data.user.language), theme: parseTheme(res.data.user.theme) });
    router.push(safeNext(next));
    router.refresh();
  }

  const field = "mt-1 w-full rounded border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700";
  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">{t(lang, register ? "auth.registerTitle" : "auth.signInTitle")}</h1>
      {register ? (
        <label className="block text-sm">
          {t(lang, "auth.displayName")}
          <input name="displayName" required maxLength={60} autoComplete="name" className={field} />
        </label>
      ) : null}
      <label className="block text-sm">
        {t(lang, "auth.email")}
        <input name="email" type="email" required maxLength={254} autoComplete="email" className={field} />
      </label>
      <label className="block text-sm">
        {t(lang, "auth.password")}
        <input
          name="password"
          type="password"
          required
          minLength={register ? 10 : undefined}
          maxLength={128}
          autoComplete={register ? "new-password" : "current-password"}
          className={field}
        />
        {register ? <span className="text-xs text-neutral-500">{t(lang, "auth.passwordHint")}</span> : null}
      </label>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      <button type="submit" disabled={busy} className="w-full rounded bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
        {t(lang, register ? "auth.submitRegister" : "auth.submitSignIn")}
      </button>
      <p className="text-sm">
        {t(lang, register ? "auth.haveAccount" : "auth.noAccount")}{" "}
        <Link className="underline" href={register ? "/login" : "/register"}>
          {t(lang, register ? "nav.signIn" : "nav.register")}
        </Link>
      </p>
    </form>
  );
}

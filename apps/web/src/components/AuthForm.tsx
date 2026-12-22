"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest, type ApiUser } from "@/lib/api";
import { afterAuthPath } from "@/lib/access";
import { applyPrefCookies } from "@/lib/prefs";
import { parseTheme, t, type Lang } from "@/lib/i18n";
import { Button, PAGE_NAV } from "./ui/Button";

/** Shared look for the auth pages' inputs. */
export const fieldClass =
  "ring-focus mt-1.5 w-full rounded-lg border border-border-strong bg-transparent px-3 py-2 text-sm text-fg transition-colors placeholder:text-subtle hover:border-subtle";

export function AuthForm({
  lang,
  mode,
  next,
  resetDone = false,
}: {
  lang: Lang;
  mode: "login" | "register";
  next?: string;
  resetDone?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const register = mode === "register";
  // The other form keeps the destination, so a visitor who switches still lands where they were going.
  const otherHref = `${register ? "/login" : "/register"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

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
    // A returning user's saved theme wins over this browser's default.
    if (!register) applyPrefCookies({ theme: parseTheme(res.data.user.theme) });
    router.push(afterAuthPath(res.data.user, next));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-6 max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-sm">
      <h1 className="text-2xl font-bold tracking-tight">{t(lang, register ? "auth.registerTitle" : "auth.signInTitle")}</h1>
      {resetDone && !register ? (
        <p role="status" className="rounded-lg border border-accent px-3 py-2 text-sm text-accent-text">
          {t(lang, "auth.resetDone")}
        </p>
      ) : null}
      {register ? (
        <label className="block text-sm font-medium">
          {t(lang, "auth.displayName")}
          <input name="displayName" required maxLength={60} autoComplete="name" className={fieldClass} />
        </label>
      ) : null}
      <label className="block text-sm font-medium">
        {t(lang, "auth.email")}
        <input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">
        {t(lang, "auth.password")}
        <input
          name="password"
          type="password"
          required
          minLength={register ? 10 : undefined}
          maxLength={128}
          autoComplete={register ? "new-password" : "current-password"}
          className={fieldClass}
        />
        {register ? <span className="mt-1 block text-xs font-normal text-subtle">{t(lang, "auth.passwordHint")}</span> : null}
      </label>
      {!register ? (
        <p className="text-sm">
          <Link href="/forgot-password" transitionTypes={[PAGE_NAV]} className="ring-focus text-muted underline underline-offset-4 hover:text-fg">
            {t(lang, "auth.forgotLink")}
          </Link>
        </p>
      ) : null}
      {error ? <p role="alert" className="text-sm text-err">{error}</p> : null}
      {register ? (
        <p className="text-xs text-subtle">
          {t(lang, "auth.agree")}{" "}
          <Link href="/terms" className="ring-focus text-muted underline underline-offset-4 hover:text-fg">
            {t(lang, "auth.terms")}
          </Link>{" "}
          {t(lang, "auth.and")}{" "}
          <Link href="/privacy" className="ring-focus text-muted underline underline-offset-4 hover:text-fg">
            {t(lang, "auth.privacy")}
          </Link>
          .
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={busy} className="w-full">
        {t(lang, register ? "auth.submitRegister" : "auth.submitSignIn")}
      </Button>
      <p className="text-sm text-muted">
        {register ? (
          <>
            {t(lang, "auth.haveAccount")}{" "}
            <Link className="ring-focus text-fg underline underline-offset-4" transitionTypes={[PAGE_NAV]} href={otherHref}>
              {t(lang, "nav.signIn")}
            </Link>
          </>
        ) : (
          <Link className="ring-focus text-fg underline underline-offset-4" transitionTypes={[PAGE_NAV]} href={otherHref}>
            {t(lang, "auth.newHere")}
          </Link>
        )}
      </p>
    </form>
  );
}

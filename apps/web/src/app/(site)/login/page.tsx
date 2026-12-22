import { AuthForm } from "@/components/AuthForm";
import { getPrefs } from "@/lib/prefsServer";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Sign in", robots: NO_INDEX };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const [{ lang }, { next, reset }] = await Promise.all([getPrefs(), searchParams]);
  return <AuthForm lang={lang} mode="login" next={next} resetDone={reset === "1"} />;
}

import { AuthForm } from "@/components/AuthForm";
import { getPrefs } from "@/lib/prefsServer";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Create your account", robots: NO_INDEX };

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ lang }, { next }] = await Promise.all([getPrefs(), searchParams]);
  return <AuthForm lang={lang} mode="register" next={next} />;
}

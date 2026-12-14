import { AuthForm } from "@/components/AuthForm";
import { getPrefs } from "@/lib/prefsServer";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const [{ lang }, { next, reset }] = await Promise.all([getPrefs(), searchParams]);
  return <AuthForm lang={lang} mode="login" next={next} resetDone={reset === "1"} />;
}

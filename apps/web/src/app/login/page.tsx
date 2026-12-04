import { AuthForm } from "@/components/AuthForm";
import { getPrefs } from "@/lib/prefsServer";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ lang }, { next }] = await Promise.all([getPrefs(), searchParams]);
  return <AuthForm lang={lang} mode="login" next={next} />;
}

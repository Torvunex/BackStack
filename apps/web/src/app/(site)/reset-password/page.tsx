import { getPrefs } from "@/lib/prefsServer";
import { ResetForm } from "./ResetForm";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Choose a new password", robots: NO_INDEX };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [{ lang }, { token }] = await Promise.all([getPrefs(), searchParams]);
  // No token is the same dead end as an expired one.
  return <ResetForm lang={lang} token={token ?? ""} />;
}

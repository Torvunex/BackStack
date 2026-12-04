"use client";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";

export function SignOutButton({ lang }: { lang: Lang }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm hover:underline"
      onClick={async () => {
        await apiRequest("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
        router.push("/");
        router.refresh();
      }}
    >
      {t(lang, "nav.signOut")}
    </button>
  );
}

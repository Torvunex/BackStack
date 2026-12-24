"use client";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { Ripple } from "@/components/ui/ripple";

type Props = { lang: Lang } & Omit<ComponentProps<"button">, "type" | "onClick">;

/** Signs out, then goes home with a fresh render. */
export function useSignOut() {
  const router = useRouter();
  return async () => {
    await apiRequest("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/");
    router.refresh();
  };
}

export function SignOutButton({ lang, className = "text-sm hover:underline", children, ...rest }: Props) {
  const signOut = useSignOut();
  return (
    <Ripple {...rest} type="button" className={className} onClick={signOut}>
      {children ?? t(lang, "nav.signOut")}
    </Ripple>
  );
}

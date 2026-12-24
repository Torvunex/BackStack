"use client";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { Ripple } from "@/components/ui/ripple";

type Props = { lang: Lang } & Omit<ComponentProps<"button">, "type" | "onClick">;

export function SignOutButton({ lang, className = "text-sm hover:underline", children, ...rest }: Props) {
  const router = useRouter();
  return (
    <Ripple
      {...rest}
      type="button"
      className={className}
      onClick={async () => {
        await apiRequest("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
        router.push("/");
        router.refresh();
      }}
    >
      {children ?? t(lang, "nav.signOut")}
    </Ripple>
  );
}

"use client";
import { useState, type ReactElement } from "react";
import { useRouter } from "next/navigation";
import { ContextMenu } from "@animate-ui/react/primitives/radix-ui/context-menu";
import { apiRequest } from "@/lib/api";
import type { RowState } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";

export type MenuAction = "open" | "newTab" | "copy" | "done";

/** What a row's right-click menu offers. Mark as done needs a signed-in row (a progress slug) that isn't done yet. */
export function menuActions({ state, progressSlug }: { state: RowState; progressSlug?: string }): MenuAction[] {
  const actions: MenuAction[] = ["open", "newTab", "copy"];
  if (progressSlug && state !== "done") actions.push("done");
  return actions;
}

const item =
  "flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-muted outline-none select-none " +
  "transition-colors duration-(--dur-fast) data-highlighted:bg-surface-2 data-highlighted:text-fg " +
  "data-disabled:pointer-events-none data-disabled:opacity-50";

type Note = "copied" | "saving" | "error" | null;

/**
 * Right-click (or long-press) menu for one lesson row. The row's link stays the trigger, so
 * clicking it still opens the lesson; the menu only adds shortcuts.
 */
export function LessonMenu({
  lang,
  href,
  state,
  progressSlug,
  children,
}: {
  lang: Lang;
  href: string;
  state: RowState;
  progressSlug?: string;
  children: ReactElement;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const actions = menuActions({ state, progressSlug });

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setNote(null);
  }

  async function copyLink(e: Event) {
    e.preventDefault(); // Keep the menu open long enough to say the link was copied.
    const ok = await navigator.clipboard?.writeText(new URL(href, window.location.origin).href).then(
      () => true,
      () => false,
    );
    setNote(ok ? "copied" : "error");
    if (ok) setTimeout(() => onOpenChange(false), 700);
  }

  async function markDone(e: Event) {
    e.preventDefault();
    if (!progressSlug || note === "saving") return;
    setNote("saving");
    const res = await apiRequest(`/api/v1/progress/lessons/${encodeURIComponent(progressSlug)}/complete`, {
      method: "POST",
    }).catch(() => null);
    if (!res?.ok) return setNote("error");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <ContextMenu.Root open={open} onOpenChange={onOpenChange}>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="z-50 min-w-48 origin-(--radix-context-menu-content-transform-origin) rounded-xl border border-border bg-bg p-1.5 shadow-md outline-none">
          <ContextMenu.Item className={item} onSelect={() => router.push(href)}>
            {t(lang, "rowMenu.open")}
          </ContextMenu.Item>
          <ContextMenu.Item className={item} onSelect={() => window.open(href, "_blank", "noopener")}>
            {t(lang, "rowMenu.newTab")}
          </ContextMenu.Item>
          <ContextMenu.Item className={item} onSelect={copyLink}>
            {t(lang, note === "copied" ? "rowMenu.copied" : "rowMenu.copy")}
          </ContextMenu.Item>
          {actions.includes("done") ? (
            <>
              <ContextMenu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
              <ContextMenu.Item className={item} disabled={note === "saving"} onSelect={markDone}>
                {t(lang, note === "saving" ? "rowMenu.saving" : "lesson.complete")}
              </ContextMenu.Item>
            </>
          ) : null}
          {note === "error" ? (
            <p role="alert" className="px-2.5 pt-1 pb-1.5 text-[12px] text-err">
              {t(lang, "auth.error.generic")}
            </p>
          ) : null}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

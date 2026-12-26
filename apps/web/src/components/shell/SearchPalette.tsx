"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { t, type Lang } from "@/lib/i18n";
import { searchHref, searchLessons, type SearchHit, type SearchItem } from "@/lib/search";
import type { SearchDoc } from "@/lib/searchIndex";
import { Icon } from "../sidebar/parts";
import { Ripple } from "@/components/ui/ripple";

const noopSubscribe = () => () => {};
const isMac = () => navigator.platform.startsWith("Mac");

/** "⌘" on a Mac once mounted; the server and first client render both say "Ctrl", so hydration matches. */
function useShortcutKey(): string {
  return useSyncExternalStore(noopSubscribe, () => (isMac() ? "⌘" : "Ctrl"), () => "Ctrl");
}

/** One result: its title (tagged when it is a guide, not a lesson) over the summary or the matched section. */
export function SearchRow({ lang, item }: { lang: Lang; item: SearchHit }) {
  return (
    <>
      <div className="flex items-center gap-2 text-sm font-medium text-fg">
        {item.title}
        {item.kind === "guide" ? (
          <span className="rounded border border-border px-1.5 text-[11px] font-normal text-subtle">{t(lang, "search.guide")}</span>
        ) : null}
      </div>
      <div className="truncate text-xs text-muted">{item.section ? t(lang, "search.in", { section: item.section }) : item.summary}</div>
    </>
  );
}

/** A search button plus the search dialog it opens (also Ctrl/⌘ + K). */
export function SearchPalette({ lang, items, signedOut }: { lang: Lang; items: SearchItem[]; signedOut: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const shortcutKey = useShortcutKey();
  // The lesson-text word lists, fetched on the first open. Until then (or if the fetch fails) only titles and summaries are searched.
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const fetchedRef = useRef(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || fetchedRef.current) return;
    fetchedRef.current = true;
    fetch("/search-index.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: unknown) => {
        if (Array.isArray(data)) setDocs(data as SearchDoc[]);
      })
      .catch(() => {});
  }, [open]);

  const results = searchLessons(items, query, docs);

  // Keep the highlighted row visible when the list scrolls.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [open, selected, listId]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setSelected(0);
    triggerRef.current?.focus();
  }, []);

  // While open: Escape closes from anywhere, and Tab stays on the input (the only focusable thing inside).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Tab") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const choose = (item: SearchItem) => {
    close();
    router.push(searchHref(item, signedOut));
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setSelected((selected + step + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[selected];
      if (item) choose(item);
    }
  };

  const label = t(lang, "search.open");
  return (
    <>
      <Ripple
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className="ring-focus press-colors flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-muted hover:border-border-strong hover:text-fg max-md:size-8 max-md:justify-center max-md:p-0"
      >
        <Icon name="search" className="size-4" />
        <span className="max-md:sr-only">{label}</span>
        <kbd className="rounded border border-border px-1.5 text-[11px] text-subtle max-md:hidden">{shortcutKey} K</kbd>
      </Ripple>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t(lang, "search.label")}
            className="w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface shadow-md"
          >
            <input
              autoFocus
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results[selected] ? `${listId}-${selected}` : undefined}
              aria-autocomplete="list"
              value={query}
              placeholder={label}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(0);
              }}
              onKeyDown={onInputKey}
              className="w-full border-b border-border bg-transparent px-4 py-3 text-sm text-fg outline-none placeholder:text-subtle"
            />
            <ul id={listId} role="listbox" aria-label={t(lang, "search.label")} className="max-h-80 overflow-y-auto p-1.5">
              {results.map((item, i) => (
                <li
                  key={item.slug}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === selected}
                  onMouseMove={() => i !== selected && setSelected(i)}
                  onClick={() => choose(item)}
                  className={`cursor-pointer rounded-lg px-3 py-2 ${i === selected ? "bg-surface-2" : ""}`}
                >
                  <SearchRow lang={lang} item={item} />
                </li>
              ))}
            </ul>
            <div role="status">
              {results.length === 0 ? <p className="px-4 pb-4 text-sm text-muted">{t(lang, "search.empty")}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

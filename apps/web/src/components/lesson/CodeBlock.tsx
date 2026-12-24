import { isValidElement, type ComponentProps, type ReactNode } from "react";
import { textOf } from "@/lib/lessonHeadings";
import { CopyCodeButton } from "./CopyCodeButton";

const LABELS: Record<string, string> = {
  bash: "Terminal",
  sh: "Terminal",
  shell: "Terminal",
  console: "Terminal",
  powershell: "Terminal",
  ps1: "Terminal",
  ts: "TypeScript",
  typescript: "TypeScript",
  js: "JavaScript",
  javascript: "JavaScript",
  py: "Python",
  python: "Python",
  go: "Go",
  golang: "Go",
  json: "JSON",
  sql: "SQL",
  yaml: "YAML",
  yml: "YAML",
  dockerfile: "Dockerfile",
  docker: "Dockerfile",
  nginx: "nginx",
  http: "HTTP",
  html: "HTML",
  ini: "Config",
  env: "Config",
};

/** The label for a fence's `language-x` class, or null when the fence names no language. */
export function codeLabel(className: string | undefined): string | null {
  const lang = className?.split(/\s+/).find((c) => c.startsWith("language-"))?.slice("language-".length);
  if (!lang) return null;
  return LABELS[lang.toLowerCase()] ?? lang;
}

/**
 * A lesson code block: language label and copy button above the code. `switcher` (Node lessons'
 * TypeScript | JavaScript buttons) takes the label's place.
 */
export function CodeBlock({ switcher, ...props }: ComponentProps<"pre"> & { switcher?: ReactNode }) {
  const child = props.children;
  const className = isValidElement<{ className?: string }>(child) ? child.props.className : undefined;
  const label = codeLabel(className);
  return (
    <figure className="code-block">
      <figcaption className="flex items-center justify-between gap-3 border-b border-border px-3 py-1.5 text-xs text-subtle">
        {switcher ?? <span>{label ?? ""}</span>}
        <CopyCodeButton text={textOf(child).replace(/\n$/, "")} />
      </figcaption>
      <pre {...props} />
    </figure>
  );
}

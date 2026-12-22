import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { remarkJsFlavor } from "@/lib/remarkJsFlavor";
import { parseFlavor } from "@/lib/codeFlavor";
import { trackComponents } from "./trackMdx";
import { FlavorRoot, FlavorSwitch } from "./FlavorSwitch";

/** Renders track MDX the way the lesson page does for the given track. */
async function render(source: string, track: "node" | "python" = "node", flavor: "ts" | "js" = "ts") {
  const { default: Content } = await evaluate(source, { ...runtime, remarkPlugins: track === "node" ? [remarkGfm, remarkJsFlavor] : [remarkGfm] });
  const body = <Content components={trackComponents(track)} />;
  return renderToStaticMarkup(track === "node" ? <FlavorRoot initial={flavor}>{body}</FlavorRoot> : body);
}

const TS = "```ts\nconst port: number = 3000;\n```";

describe("TypeScript / JavaScript in Node lessons", () => {
  it("puts a JavaScript twin next to each TypeScript block, each in its own pane", async () => {
    const html = await render(TS);
    expect(html).toContain('data-flavor="ts"');
    expect(html).toContain('data-flavor="js"');
    expect(html).toContain("const port: number = 3000;");
    expect(html).toContain("const port = 3000;");
    expect(html).toContain('class="language-js"');
  });

  it("shows the TypeScript / JavaScript switch on code blocks that have two versions", async () => {
    const html = await render(TS);
    expect(html.match(/aria-pressed/g)?.length).toBe(4); // two buttons in each pane's caption
    expect(html).toContain("TypeScript");
    expect(html).toContain("JavaScript");
  });

  it("starts on the saved choice, so the page is right before any script runs", async () => {
    expect(await render(TS, "node", "js")).toContain('data-code-flavor="js"');
    expect(await render(TS, "node", "ts")).toContain('data-code-flavor="ts"');
  });

  it("pairs terminal blocks whose commands differ", async () => {
    const html = await render("```bash\nnpx tsx server.ts\n```");
    expect(html).toContain("npx tsx server.ts");
    expect(html).toContain("node server.js");
  });

  it("leaves blocks that are the same in both untouched, with no switch", async () => {
    const html = await render("```bash\ncurl http://localhost:3000/health\n```");
    expect(html).not.toContain("data-flavor");
    expect(html).not.toContain("aria-pressed");
  });

  it("shows tsconfig.json only in TypeScript", async () => {
    const html = await render('```json\n{ "compilerOptions": {} }\n```');
    expect(html).toContain('data-flavor="ts"');
    expect(html).not.toContain('data-flavor="js"');
  });

  it("pairs file names and commands inside sentences", async () => {
    const html = await render("Run `npx tsx server.ts` now.");
    expect(html).toContain('<span data-flavor="ts"><code>npx tsx server.ts</code></span>');
    expect(html).toContain('<span data-flavor="js"><code>node server.js</code></span>');
  });

  it("supports <Only ts> and <Only js> for prose", async () => {
    const html = await render("<Only ts>\n\nCopy tsconfig.\n\n</Only>\n\n<Only js>\n\nNo config needed.\n\n</Only>");
    expect(html).toContain('<div data-flavor="ts"><p>Copy tsconfig.</p></div>');
    expect(html).toContain('<div data-flavor="js"><p>No config needed.</p></div>');
  });

  it("hides TypeScript / JavaScript prose and leaves Python lessons alone", async () => {
    const html = await render("<Only ts>\n\nCopy tsconfig.\n\n</Only>\n\n" + "```python\nport = 3000\n```", "python");
    expect(html).not.toContain("Copy tsconfig.");
    expect(html).not.toContain("data-flavor");
  });
});

describe("FlavorSwitch", () => {
  it("marks the current choice as pressed", () => {
    const html = renderToStaticMarkup(
      <FlavorRoot initial="js">
        <FlavorSwitch lang="en" />
      </FlavorRoot>,
    );
    // TypeScript first and not pressed, then JavaScript pressed (Button wraps its text, so match loosely).
    expect(html).toMatch(/aria-pressed="false"(?:(?!aria-pressed)[\s\S])*TypeScript(?:(?!aria-pressed)[\s\S])*aria-pressed="true"(?:(?!aria-pressed)[\s\S])*JavaScript/);
  });
});

describe("parseFlavor", () => {
  it("is TypeScript unless the cookie says JavaScript", () => {
    expect(parseFlavor("js")).toBe("js");
    expect(parseFlavor("ts")).toBe("ts");
    expect(parseFlavor(undefined)).toBe("ts");
    expect(parseFlavor("python")).toBe("ts");
  });
});

describe("every Node lesson renders in both versions", async () => {
  const { listTrackLessons, getTrackLesson } = await import("@/lib/tracks");
  const lessons = await listTrackLessons();
  it.each(lessons.map((l) => l.slug))("%s", async (slug) => {
    const lesson = await getTrackLesson(slug);
    const html = await render(lesson!.source, "node", "js");
    expect(html).toContain('data-code-flavor="js"');
    // The JavaScript pane never shows TypeScript tooling (stack traces and prose under <Only ts> aside).
    const jsPanes = [...html.matchAll(/<(div|span) data-flavor="js">([\s\S]*?)<\/\1>/g)].map((m) => m[2]).join("\n");
    expect(jsPanes).not.toMatch(/npx tsx|\.ts\b|@types\//);
  });
});

describe("keeping the clicked switch in place", () => {
  type P = { dataset: { flavor: string }; previousElementSibling: P | null; nextElementSibling: P | null };
  /** A row of sibling panes, as in a lesson: each block's two versions sit next to each other. */
  const row = (...flavors: string[]) => {
    const panes: P[] = flavors.map((flavor) => ({ dataset: { flavor }, previousElementSibling: null, nextElementSibling: null }));
    panes.forEach((p, i) => { p.previousElementSibling = panes[i - 1] ?? null; p.nextElementSibling = panes[i + 1] ?? null; });
    return panes;
  };

  it("anchors on the block's own twin, right next to it, not an earlier pane of the other version", async () => {
    const { anchorAfterSwitch } = await import("./FlavorSwitch");
    // An <Only ts> paragraph, then a block's TypeScript and JavaScript panes.
    const [, ts, js] = row("ts", "ts", "js");
    expect(anchorAfterSwitch(ts as never, "js")).toBe(js);
    expect(anchorAfterSwitch(js as never, "ts")).toBe(ts);
  });

  it("looks back from a JavaScript pane even when an <Only ts> paragraph follows it", async () => {
    const { anchorAfterSwitch } = await import("./FlavorSwitch");
    const [ts, js] = row("ts", "js", "ts");
    expect(anchorAfterSwitch(js as never, "ts")).toBe(ts);
  });

  it("keeps the same pane when it has no twin", async () => {
    const { anchorAfterSwitch } = await import("./FlavorSwitch");
    const [only] = row("ts");
    expect(anchorAfterSwitch(only as never, "js")).toBe(only);
  });
});

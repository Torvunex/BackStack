import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { Button } from "./Button";
import { Tag } from "./Tag";

describe("Button", () => {
  it("renders a link when href is set", () => {
    const html = renderToStaticMarkup(<Button variant="primary" href="/x">Go</Button>);
    expect(html).toMatch(/^<a[^>]*\shref="\/x"/);
    expect(html).not.toContain("<button");
  });

  it("renders a native button with type=button by default", () => {
    const html = renderToStaticMarkup(<Button variant="secondary">Save</Button>);
    expect(html).toMatch(/^<button[^>]*\stype="button"/);
  });

  it("while loading is busy and disabled, and keeps its label in the DOM", () => {
    const html = renderToStaticMarkup(<Button variant="primary" loading>Save</Button>);
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).toMatch(/class="[^"]*\binvisible\b[^"]*"[^>]*>Save</);
  });

  it("is neither busy nor disabled by default", () => {
    const html = renderToStaticMarkup(<Button variant="quiet">Save</Button>);
    expect(html).not.toContain("aria-busy=");
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).not.toMatch(/\binvisible\b/);
  });
});

describe("Tag", () => {
  it("free has its text and the emerald outline", () => {
    const html = renderToStaticMarkup(<Tag tone="free">Free preview</Tag>);
    expect(html).toContain("Free preview");
    expect(html).toMatch(/class="[^"]*\bborder-accent\b/);
  });

  it("other tones stay neutral", () => {
    for (const tone of ["done", "skipped", "next", "suggested"] as const) {
      expect(renderToStaticMarkup(<Tag tone={tone}>x</Tag>)).not.toContain("accent");
    }
  });
});

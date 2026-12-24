import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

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

  it("ripples and presses in on a spring (Motion), and does not move on hover", () => {
    const html = renderToStaticMarkup(<Button variant="primary">Go</Button>);
    expect(html).toContain('data-slot="ripple-button"');
    expect(html).toMatch(/style="[^"]*overflow:hidden/);
    const classes = html.match(/class="([^"]*)"/)![1].split(" ");
    // Dark ripple on the amber fill; only colours ease in CSS, so nothing fights Motion's press.
    expect(classes).toContain("[--ripple-button-ripple-color:var(--on-accent)]");
    expect(classes).toContain("press-colors");
    expect(classes).not.toContain("press");
    expect(classes.filter((c) => c.startsWith("transition-") || c.startsWith("duration-") || c.startsWith("ease-"))).toEqual([]);
    expect(classes.filter((c) => c.includes("translate-"))).toEqual([]);
  });

  it("ripples on link buttons too, in the text colour on plain buttons", () => {
    const html = renderToStaticMarkup(<Button variant="secondary" href="/x">Go</Button>);
    expect(html).toMatch(/^<a[^>]*data-slot="ripple-button"/);
    expect(html).toContain("[--ripple-button-ripple-color:var(--fg)]");
  });

  it("is neither busy nor disabled by default", () => {
    const html = renderToStaticMarkup(<Button variant="quiet">Save</Button>);
    expect(html).not.toContain("aria-busy=");
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).not.toMatch(/\binvisible\b/);
  });
});

describe("Tag", () => {
  it("free has its text and the accent outline", () => {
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

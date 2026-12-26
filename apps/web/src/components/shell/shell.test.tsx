import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { ThemeButton } from "./ThemeButton";
import { SearchPalette, SearchRow } from "./SearchPalette";
import { AppShell } from "./AppShell";

describe("ThemeButton", () => {
  it("is a two-option switch, sun then moon, with no visible text labels", () => {
    const html = renderToStaticMarkup(<ThemeButton lang="en" theme="system" />);
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Switch between light and dark"');
    expect(html).toContain('aria-label="Light theme"');
    expect(html).toContain('aria-label="Dark theme"');
    expect(html.indexOf("Light theme")).toBeLessThan(html.indexOf("Dark theme"));
    for (const label of [">Light<", ">Dark<", ">Auto<"]) expect(html).not.toContain(label);
  });
  it("places the sliding highlight by CSS, so the server render never shows the wrong side", () => {
    const html = renderToStaticMarkup(<ThemeButton lang="en" theme="system" />);
    expect(html).toContain('data-slot="theme-highlight"');
    expect(html).toContain("dark:translate-x-full");
  });
  it("marks the chosen theme pressed when it is known", () => {
    const dark = renderToStaticMarkup(<ThemeButton lang="en" theme="dark" />);
    expect(dark).toMatch(/aria-label="Dark theme"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*aria-label="Dark theme"/);
    expect(dark).toMatch(/aria-label="Light theme"[^>]*aria-pressed="false"|aria-pressed="false"[^>]*aria-label="Light theme"/);
  });
});

describe("SearchPalette", () => {
  it("SearchPalette renders a closed trigger with the shortcut chip", () => {
    const html = renderToStaticMarkup(<SearchPalette lang="en" items={[]} signedOut />);
    expect(html).toContain("Search…");
    expect(html).toContain("Ctrl K");
    expect(html).not.toContain('role="dialog"');
  });
});

describe("SearchRow", () => {
  const item = { slug: "s", title: "Roles", summary: "who may do what", href: "/x" };
  it("tags a guide result and leaves a lesson result plain", () => {
    expect(renderToStaticMarkup(<SearchRow lang="en" item={{ ...item, kind: "guide" }} />)).toContain(">Guide<");
    expect(renderToStaticMarkup(<SearchRow lang="en" item={item} />)).not.toContain("Guide");
  });
});

describe("AppShell", () => {
  it("AppShell renders the top bar and the server-side collapsed state", () => {
    const html = renderToStaticMarkup(
      <AppShell lang="en" theme="dark" collapsed searchItems={[]} signedOut sidebar={<nav>side</nav>}><p>page</p></AppShell>,
    );
    expect(html).toContain('data-collapsed="true"');
    expect(html).toContain('aria-label="Toggle sidebar"');
    expect(html).toContain(">BackStack<");
    expect(html).toContain("Ctrl K");
    expect(html).toContain("Switch between light and dark");
  });
});

describe("AppShell Lab panel", () => {
  const shell = (over: Partial<React.ComponentProps<typeof AppShell>> = {}) =>
    renderToStaticMarkup(
      <AppShell lang="en" theme="dark" collapsed={false} searchItems={[]} signedOut={false} labPasses={[]} sidebar={<nav>side</nav>} {...over}><p>page</p></AppShell>,
    );

  it("adds a Terminal button that controls a closed panel", () => {
    const html = shell();
    expect(html).toMatch(/<button[^>]*aria-controls="lab-panel"[^>]*aria-expanded="false"/);
    expect(html).toContain(">Terminal<");
    expect(html).toMatch(/<section[^>]*id="lab-panel"[^>]* inert=""/);
  });

  it("keeps the panel closed on first render, so the server and browser agree", () => {
    expect(shell()).toContain('data-open="false"');
  });

  it("still offers the panel to a signed-out visitor, with the sign-in line inside", () => {
    const html = shell({ signedOut: true, labPasses: null });
    expect(html).toContain("Sign in to see your passes");
  });
});

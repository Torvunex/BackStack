import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { ThemeButton } from "./ThemeButton";
import { SearchPalette } from "./SearchPalette";
import { AppShell } from "./AppShell";

describe("ThemeButton", () => {
  it("renders both icons, one shown per theme by CSS, and no option list", () => {
    const html = renderToStaticMarkup(<ThemeButton lang="en" theme="system" />);
    expect(html).toContain('aria-label="Switch between light and dark"');
    expect(html).toContain("dark:hidden"); // sun: light only
    expect(html).toContain("dark:block"); // moon: dark only
    for (const label of [">Light<", ">Dark<", ">Auto<"]) expect(html).not.toContain(label);
  });
});

describe("SearchPalette", () => {
  it("SearchPalette renders a closed trigger with the shortcut chip", () => {
    const html = renderToStaticMarkup(<SearchPalette lang="en" items={[]} signedOut />);
    expect(html).toContain("Search lessons…");
    expect(html).toContain("Ctrl K");
    expect(html).not.toContain('role="dialog"');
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

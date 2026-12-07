import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { ThemeButton } from "./ThemeButton";

describe("ThemeButton", () => {
  it("renders both icons, one shown per theme by CSS, and no option list", () => {
    const html = renderToStaticMarkup(<ThemeButton lang="en" theme="system" />);
    expect(html).toContain('aria-label="Switch between light and dark"');
    expect(html).toContain("dark:hidden"); // sun: light only
    expect(html).toContain("dark:block"); // moon: dark only
    for (const label of [">Light<", ">Dark<", ">Auto<"]) expect(html).not.toContain(label);
  });
});

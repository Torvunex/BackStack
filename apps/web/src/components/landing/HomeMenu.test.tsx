import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HomeMenu } from "./HomeMenu";

describe("HomeMenu", () => {
  it("opens the phone menu as a drawer", () => {
    const html = renderToStaticMarkup(<HomeMenu />);
    expect(html).toContain('aria-label="Menu"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    // The links live in the closed drawer, so they aren't on the page yet.
    expect(html).not.toContain('href="/learn"');
  });
});

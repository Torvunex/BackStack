import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { challenges } from "@backstack/challenges";
import { LabPanel } from "./LabPanel";

const passes = [
  { challenge: "01-health-check", version: 1, passedAt: "2026-12-12T10:00:00.000Z" },
  { challenge: "03-validate-input", version: 1, passedAt: "2026-12-14T10:00:00.000Z" },
];

const render = (over: Partial<React.ComponentProps<typeof LabPanel>> = {}) =>
  renderToStaticMarkup(<LabPanel lang="en" id="lab-panel" open signedOut={false} passes={passes} onClose={() => {}} {...over} />);

describe("LabPanel", () => {
  it("lists every challenge as a link to its page, with a check for each pass", () => {
    const html = render();
    for (const c of challenges) expect(html).toContain(`href="/lab/${c.slug}"`);
    expect(html.match(/data-passed="true"/g)).toHaveLength(2);
    expect(html).toContain("passed 12 Dec 2026");
    expect(html).toContain(`2 of ${challenges.length} passed`);
  });

  it("shows the terminal-style command line as decoration only", () => {
    expect(render()).toContain("backstack-lab list --passed");
  });

  it("is inert and not announced while closed, and reachable while open", () => {
    expect(render({ open: false })).toMatch(/<section[^>]* inert=""/);
    expect(render({ open: true })).not.toMatch(/<section[^>]* inert=""/);
  });

  it("asks a signed-out visitor to sign in instead of listing challenges", () => {
    const html = render({ signedOut: true, passes: null });
    expect(html).toContain("Sign in to see your passes");
    expect(html).toContain('href="/login"');
    expect(html).not.toContain('href="/lab/01-health-check"');
  });

  it("says so when passes could not be loaded, rather than showing 0 passed", () => {
    const html = render({ passes: null });
    expect(html).toContain("Couldn&#x27;t load your passes right now");
    expect(html).not.toContain("0 of");
  });

  it("has a close button", () => {
    expect(render()).toContain('aria-label="Close the terminal"');
  });
});

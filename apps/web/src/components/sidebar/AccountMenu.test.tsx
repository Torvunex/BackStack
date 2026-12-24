import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

import { AccountMenu } from "./AccountMenu";

describe("AccountMenu", () => {
  it("opens from the avatar as an Animate UI dropdown, closed until clicked", () => {
    const html = renderToStaticMarkup(
      <AccountMenu lang="en" user={{ displayName: "Rafi", email: "r@example.test" }} progress={null} lessons={[]} next={null} trackLine={null} />,
    );
    expect(html).toMatch(/<button[^>]*aria-haspopup="menu"[^>]*>/);
    expect(html).toMatch(/<button[^>]*data-state="closed"[^>]*>/);
    expect(html).toContain("Account: Rafi");
    expect(html).not.toContain('role="menu"');
  });
});

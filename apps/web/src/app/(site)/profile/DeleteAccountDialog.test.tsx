import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DeleteAccountForm } from "./DeleteAccountForm";

describe("DeleteAccountForm", () => {
  it("opens the password step in a dialog instead of inline", () => {
    const html = renderToStaticMarkup(<DeleteAccountForm lang="en" />);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Delete account");
    // The password field lives in the closed dialog, so it isn't on the page yet.
    expect(html).not.toContain('type="password"');
  });
});

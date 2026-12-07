import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { WakingUp } from "./WakingUp";

describe("WakingUp", () => {
  const html = renderToStaticMarkup(<WakingUp lang="en" />);

  it("uses the translated strings", () => {
    expect(html).toContain("Waking up the server");
    expect(html).toContain("Retry");
    // The "still trying" hint only appears after the automatic refreshes run out.
    expect(html).not.toContain("Still trying");
  });

  it("spins only when motion is allowed, with theme tokens", () => {
    const spinner = html.match(/<div aria-hidden="true" class="([^"]*)"/)?.[1] ?? "";
    expect(spinner).toContain("motion-safe:animate-spin");
    expect(spinner.split(" ")).not.toContain("animate-spin");
    expect(spinner).toContain("border-border");
    expect(spinner).toContain("border-t-accent");
    expect(spinner).not.toMatch(/neutral|emerald/);
  });

  it("renders Retry as the shared secondary button", () => {
    const retry = html.match(/<button[^>]*>/)?.[0] ?? "";
    expect(retry).toContain("border-border-strong");
    expect(retry).toContain('type="button"');
  });
});

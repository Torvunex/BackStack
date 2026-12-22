import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

import { AuthForm } from "@/components/AuthForm";
import { HomeFooter } from "@/components/landing/HomeFooter";
import PrivacyPage from "@/app/(site)/privacy/page";
import TermsPage from "@/app/(site)/terms/page";

describe("sign-up links the terms and privacy policy", () => {
  it("the sign-up form says creating an account accepts both, with links", () => {
    const html = renderToStaticMarkup(<AuthForm lang="en" mode="register" />);
    expect(html).toContain("By creating an account you agree to the");
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');
  });
  it("the sign-in form doesn't", () => {
    const html = renderToStaticMarkup(<AuthForm lang="en" mode="login" />);
    expect(html).not.toContain('href="/terms"');
  });
  it("the home footer links both", () => {
    const html = renderToStaticMarkup(<HomeFooter community={null} />);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
  });
});

describe("privacy policy", () => {
  const html = renderToStaticMarkup(<PrivacyPage />);
  it("names what is stored, the cookies, where it is kept and how to delete it", () => {
    expect(html).toMatch(/<h1[^>]*>Privacy policy<\/h1>/);
    for (const text of ["bs_session", "bs_theme", "bs_code", "Neon", "Render", "Vercel", "Brevo", "Singapore", "Delete account"]) expect(html).toContain(text);
  });
});

describe("terms of use", () => {
  it("has a heading and covers the Lab's self-reported passes", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    expect(html).toMatch(/<h1[^>]*>Terms of use<\/h1>/);
    expect(html).toContain("self-reported");
  });
});

import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NotFoundState } from "./NotFoundState";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";

describe("NotFoundState", () => {
  const html = renderToStaticMarkup(<NotFoundState />);
  it("says the page doesn't exist, as a heading", () => {
    expect(html).toMatch(/<h1[^>]*>This page doesn&#x27;t exist<\/h1>/);
    expect(html).toContain("404");
  });
  it("links home and to the lessons", () => {
    expect(html).toContain('href="/"');
    expect(html).toContain("Go home");
    expect(html).toContain('href="/learn"');
    expect(html).toContain("Browse lessons");
  });
});

describe("ErrorState", () => {
  const html = renderToStaticMarkup(<ErrorState onRetry={() => {}} />);
  it("says what happened and offers a retry and a way home", () => {
    expect(html).toMatch(/<h1[^>]*>Something went wrong<\/h1>/);
    expect(html).toContain("Try again");
    expect(html).toContain('href="/"');
  });
  it("shows the error's reference when Next gives one", () => {
    expect(renderToStaticMarkup(<ErrorState onRetry={() => {}} digest="abc123" />)).toContain("abc123");
  });
});

describe("LoadingState", () => {
  it("is announced as loading and hides its placeholder shapes from screen readers", () => {
    const html = renderToStaticMarkup(<LoadingState />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading");
    expect(html).toContain('aria-hidden="true"');
  });
});

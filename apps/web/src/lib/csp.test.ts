import { describe, expect, it } from "vitest";
import { buildCsp, CSP_REPORT_PATH, readCspReports, takeReportSlot } from "./csp";

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((part) => part.trim().split(/\s+/))
      .filter((words) => words[0])
      .map(([name, ...values]) => [name, values]),
  );
}

describe("buildCsp", () => {
  const prod = directives(buildCsp({ dev: false, apiUrl: "https://backstack.onrender.com" }));

  it("allows only this site by default and blocks plugins and foreign forms", () => {
    expect(prod.get("default-src")).toEqual(["'self'"]);
    expect(prod.get("object-src")).toEqual(["'none'"]);
    expect(prod.get("base-uri")).toEqual(["'self'"]);
    expect(prod.get("form-action")).toEqual(["'self'"]);
  });

  it("lets the browser call the API's own address", () => {
    expect(prod.get("connect-src")).toEqual(["'self'", "https://backstack.onrender.com"]);
  });

  it("adds nothing for an API reached through this site's own /api path", () => {
    expect(directives(buildCsp({ dev: false, apiUrl: "" })).get("connect-src")).toEqual(["'self'"]);
  });

  it("allows the SQL try-it engine (WebAssembly) but not eval in production", () => {
    const scripts = prod.get("script-src") ?? [];
    expect(scripts).toContain("'wasm-unsafe-eval'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it("allows eval and the reload socket only in development", () => {
    const dev = directives(buildCsp({ dev: true, apiUrl: "http://localhost:4000" }));
    expect(dev.get("script-src")).toContain("'unsafe-eval'");
    expect(dev.get("connect-src")).toEqual(["'self'", "http://localhost:4000", "ws:"]);
  });

  it("allows lesson videos from the embed host only", () => {
    expect(prod.get("frame-src")).toEqual(["https://www.youtube-nocookie.com"]);
    const custom = directives(buildCsp({ dev: false, apiUrl: "", videoBase: "https://player.vimeo.com/video/" }));
    expect(custom.get("frame-src")).toEqual(["https://player.vimeo.com"]);
  });

  it("sends reports to this site", () => {
    expect(prod.get("report-uri")).toEqual([CSP_REPORT_PATH]);
    expect(prod.get("report-to")).toEqual(["csp"]);
  });

  it("ignores an API address that is not a URL", () => {
    expect(directives(buildCsp({ dev: false, apiUrl: "not a url" })).get("connect-src")).toEqual(["'self'"]);
  });
});

describe("readCspReports", () => {
  it("reads the older report-uri format and drops query strings", () => {
    const body = JSON.stringify({
      "csp-report": {
        "document-uri": "https://back-stack.vercel.app/reset-password?token=secret123",
        "violated-directive": "script-src-elem",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/x.js?k=1",
        "source-file": "https://back-stack.vercel.app/_next/static/chunk.js",
        "line-number": 4,
      },
    });
    expect(readCspReports(body)).toEqual([
      { directive: "script-src-elem", blocked: "https://evil.example/x.js", page: "/reset-password", source: "/_next/static/chunk.js", line: 4 },
    ]);
  });

  it("reads the newer Reporting API format and skips other report types", () => {
    const body = JSON.stringify([
      {
        type: "csp-violation",
        body: { documentURL: "https://back-stack.vercel.app/learn", effectiveDirective: "img-src", blockedURL: "data" },
      },
      { type: "deprecation", body: { message: "x" } },
    ]);
    expect(readCspReports(body)).toEqual([{ directive: "img-src", blocked: "data", page: "/learn" }]);
  });

  it("returns nothing for junk", () => {
    expect(readCspReports("not json")).toEqual([]);
    expect(readCspReports("{}")).toEqual([]);
    expect(readCspReports("null")).toEqual([]);
  });

  it("keeps at most 10 reports and cuts long values", () => {
    const one = { type: "csp-violation", body: { documentURL: "https://a.b/", effectiveDirective: "x".repeat(500) } };
    const reports = readCspReports(JSON.stringify(Array.from({ length: 50 }, () => one)));
    expect(reports).toHaveLength(10);
    expect(reports[0].directive.length).toBeLessThanOrEqual(100);
  });
});

describe("takeReportSlot", () => {
  it("allows 20 reports a minute per visitor", () => {
    const counts = new Map<string, { start: number; n: number }>();
    for (let i = 0; i < 20; i++) expect(takeReportSlot(counts, "1.2.3.4", 1000)).toBe(true);
    expect(takeReportSlot(counts, "1.2.3.4", 1000)).toBe(false);
    expect(takeReportSlot(counts, "5.6.7.8", 1000)).toBe(true);
    expect(takeReportSlot(counts, "1.2.3.4", 61_001)).toBe(true);
  });

  it("forgets old visitors so memory stays bounded", () => {
    const counts = new Map<string, { start: number; n: number }>();
    for (let i = 0; i < 2000; i++) takeReportSlot(counts, `ip${i}`, 0);
    takeReportSlot(counts, "late", 120_000);
    expect(counts.size).toBe(1);
  });
});

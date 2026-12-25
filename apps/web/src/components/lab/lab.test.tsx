import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { challenges, getChallenge, type Challenge } from "@backstack/challenges";

vi.mock("next/navigation", () => ({
  usePathname: () => "/lab",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { ChallengeList } from "./ChallengeList";
import { LabProgress } from "./LabProgress";
import { ChallengeStatement } from "./ChallengeStatement";
import { Devices, removeErrorText } from "./Devices";
import { LinkForm, LinkReview, codeChars, normalizeUserCode } from "./LinkForm";
import { stepLine } from "./steps";

const ch = (slug: string): Challenge => {
  const found = getChallenge(slug);
  if (!found) throw new Error(`no challenge ${slug}`);
  return found;
};

describe("ChallengeList", () => {
  it("shows the seven challenges in order, each linking to its page", () => {
    const html = renderToStaticMarkup(<ChallengeList lang="en" passed={[]} />);
    const hrefs = [...html.matchAll(/href="(\/lab\/[^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(challenges.map((c) => `/lab/${c.slug}`));
    expect(hrefs).toHaveLength(7);
    expect(html).toContain("After lesson:");
    expect(html).toContain('href="/learn/track/04-your-first-server"');
  });
  it("marks Passed only on the passed slugs", () => {
    const html = renderToStaticMarkup(<ChallengeList lang="en" passed={["02-echo-json", "05-persist-notes"]} />);
    expect(html.match(/>Passed</g)).toHaveLength(2);
    const rows = html.split("<li").slice(1);
    const passedRows = rows.filter((r) => r.includes(">Passed<")).map((r) => /href="\/lab\/([^"]+)"/.exec(r)?.[1]);
    expect(passedRows).toEqual(["02-echo-json", "05-persist-notes"]);
  });
  it("shows no Passed at all when nothing is passed", () => {
    expect(renderToStaticMarkup(<ChallengeList lang="en" passed={[]} />)).not.toContain(">Passed<");
  });
  it("numbers the challenges 01 to 07", () => {
    const html = renderToStaticMarkup(<ChallengeList lang="en" passed={[]} />);
    for (let i = 1; i <= 7; i++) expect(html).toContain(`>0${i}<`);
  });
});

describe("LabProgress", () => {
  it("counts passes and offers the first unpassed challenge as next", () => {
    const html = renderToStaticMarkup(<LabProgress lang="en" passed={["01-health-check"]} />);
    expect(html).toContain("1 of 7 passed");
    expect(html).toContain("Next challenge");
    expect(html).toContain('href="/lab/02-echo-json"');
    expect(html).toContain("Echo JSON");
  });
  it("says passes are self-reported by the learner's computer", () => {
    const html = renderToStaticMarkup(<LabProgress lang="en" passed={[]} />);
    expect(html).toContain("Passes are self-reported: the checks run on your computer, and it sends BackStack the result.");
  });
  it("drops the next card once every challenge is passed", () => {
    const html = renderToStaticMarkup(<LabProgress lang="en" passed={challenges.map((c) => c.slug)} />);
    expect(html).toContain("7 of 7 passed");
    expect(html).not.toContain("Next challenge");
    expect(html).toContain("All seven passed");
  });
});

describe("stepLine", () => {
  it("writes an http step as method, path, body and the accepted statuses", () => {
    const steps = ch("01-health-check").steps;
    expect(stepLine("en", steps[0])).toBe('GET /health → 200, "status" is "ok"');
    const empty = ch("03-validate-input").steps[1];
    expect(stepLine("en", empty)).toBe('POST /todos {"title":""} → 400 or 422, "error" is a string');
  });
  it("shortens long bodies and names placeholders", () => {
    const long = ch("03-validate-input").steps[3];
    expect(stepLine("en", long).length).toBeLessThan(80);
    expect(stepLine("en", ch("01-health-check").steps[1])).not.toContain("{{");
  });
  it("writes a sql step as a Lab database check", () => {
    const sql = ch("05-persist-notes").steps.find((s) => s.kind === "sql")!;
    expect(stepLine("en", sql)).toBe(sql.name);
  });
  it("says each SQL step by its own name, so they do not all read the same", () => {
    const names = ch("05-persist-notes").steps.filter((s) => s.kind === "sql").map((s) => stepLine("en", s));
    expect(new Set(names).size).toBe(names.length);
    const all = challenges.flatMap((c) => c.steps.filter((s) => s.kind === "sql").map((s) => stepLine("en", s)));
    expect(all).not.toContain("BackStack checks the Lab database");
  });
  it("writes body expectations in plain words after the status", () => {
    const line = (slug: string, i: number) => stepLine("en", ch(slug).steps[i]!);
    expect(line("04-todo-crud", 0)).toBe('POST /todos {"title":"Buy milk"} → 201, "title" is "Buy milk", "done" is false');
    expect(line("03-validate-input", 0)).toContain('"id" is a number');
    expect(line("04-todo-crud", 2)).toContain("the body is a list");
    expect(stepLine("en", ch("04-todo-crud").steps.find((s) => s.kind === "http" && s.expect.emptyBody)!)).toContain("an empty body");
    expect(stepLine("en", ch("04-todo-crud").steps.find((s) => s.kind === "http" && s.expect.body?.some((b) => "length" in b))!)).toContain("the body has 1 item");
    const p7 = ch("07-admin-and-paging").steps.filter((s) => s.kind === "http").map((s) => stepLine("en", s)).join("\n");
    expect(p7).toContain('"text" of each item in "items": ["n1","n2"]');
    expect(p7).toContain('"items" has 2 items');
    expect(p7).toContain('"next" is null');
    expect(p7).toContain('"next" is a string');
  });
  it("names an index path as an item", () => {
    const step = { kind: "http", name: "n", request: { method: "GET", path: "/x" }, expect: { status: 200, body: [{ path: "1.text", equals: "b" }, { path: "items.0.id", type: "number" }] } } as const;
    expect(stepLine("en", step as never)).toBe('GET /x → 200, "text" of item 2 is "b", "id" of item 1 in "items" is a number');
  });
});

describe("ChallengeStatement", () => {
  const render = (slug: string, track: "node" | "python" | "go" | null = null, passedAt: string | null = null) =>
    renderToStaticMarkup(<ChallengeStatement lang="en" challenge={ch(slug)} track={track} passedAt={passedAt} deviceName={null} initialRun={null} initialNow={Date.now()} />);

  it("01 shows the steps, the command and starter code, and no Lab database box", () => {
    const html = render("01-health-check");
    expect(html).toContain("GET /health → 200");
    expect(html).toContain("npx backstack-lab check 01-health-check");
    expect(html).toContain("app.get(");
    expect(html).toContain("@app.get(");
    expect(html).not.toContain("Lab database");
  });
  it("starter code follows the chosen track, with the other language folded away", () => {
    const python = render("01-health-check", "python");
    expect(python.indexOf("@app.get(")).toBeLessThan(python.indexOf("app.get("));
    const node = render("01-health-check", "node");
    expect(node.indexOf("app.get(")).toBeLessThan(node.indexOf("@app.get("));
    expect(node).toContain("<details");
    // No track chosen: both are open and Node comes first.
    const none = render("01-health-check", null);
    expect(none.indexOf("app.get(")).toBeLessThan(none.indexOf("@app.get("));
    expect(none).not.toContain("<details");
  });
  it("a Go learner sees the Go starter first, with Node and Python folded away", () => {
    const html = render("01-health-check", "go");
    const folded = html.indexOf("<details");
    expect(html.indexOf("HandleFunc(")).toBeGreaterThan(-1);
    expect(html.indexOf("HandleFunc(")).toBeLessThan(folded);
    expect(html.indexOf("app.get(")).toBeGreaterThan(folded);
    expect(html.indexOf("app.get(")).toBeLessThan(html.indexOf("@app.get("));
    expect(html).toContain("</details>");
  });
  it("03 shows hint buttons and none of the hint text", () => {
    const c = ch("03-validate-input");
    const html = render("03-validate-input");
    expect(html.match(/Show hint/g)).toHaveLength(c.hints!.length);
    // The whole hint, not its opening words: a hint may start like a step name, and step names are on the page.
    for (const hint of c.hints!) expect(html).not.toContain(hint);
    expect(html).not.toContain("Starter code");
  });
  it("shows the Lab database box only for 05 to 07, with the env line, the warning and the setup SQL", () => {
    for (const c of challenges) {
      const html = render(c.slug);
      if (!c.needsDatabase) {
        expect(html, c.slug).not.toContain("Lab database");
        continue;
      }
      expect(html, c.slug).toContain("Lab database");
      expect(html, c.slug).toContain("LAB_DATABASE_URL=");
      expect(html, c.slug).toContain("erases every table");
      expect(html, c.slug).toContain("create table notes");
    }
    expect(render("05-persist-notes")).toContain(ch("05-persist-notes").steps.find((s) => s.kind === "sql")!.name);
  });
  it("06 and 07 give no starter and no hints", () => {
    for (const slug of ["06-protected-notes", "07-admin-and-paging"]) {
      const html = render(slug);
      expect(html).not.toContain("Show hint");
      expect(html).not.toContain("Starter code");
    }
  });
  it("shows the pass date only when passed", () => {
    expect(render("02-echo-json")).not.toContain("Passed on");
    expect(render("02-echo-json", null, "2026-12-14T10:00:00.000Z")).toContain("Passed on 14 Dec 2026");
  });
  it("links back to the lesson", () => {
    expect(render("02-echo-json")).toContain('href="/learn/track/07-status-codes-and-errors"');
  });
  it("puts starter code and setup SQL in labelled code boxes with Copy", () => {
    const html = render("01-health-check", "node");
    expect(html).toContain("JavaScript");
    expect(html).toContain("Python");
    expect(html).toContain(">Copy<");
    expect(render("05-persist-notes")).toContain("SQL");
  });
  it("ticks the checklist only once passed", () => {
    expect(render("01-health-check")).not.toContain('data-checked="true"');
    const passed = render("01-health-check", null, "2026-12-14T10:00:00.000Z");
    expect(passed.match(/data-checked="true"/g)).toHaveLength(ch("01-health-check").steps.length);
  });
  it("shows the database warning in the theme's error colour", () => {
    const html = render("05-persist-notes");
    expect(html).toContain("text-err");
    expect(html).not.toContain("red-700");
  });
  it("ends with links to the next and previous challenges", () => {
    const first = render("01-health-check");
    expect(first).toContain('href="/lab/02-echo-json"');
    expect(first).toContain("Next challenge");
    const last = render("07-admin-and-paging");
    expect(last).not.toContain("Next challenge");
    expect(last).toContain('href="/lab/06-protected-notes"');
    expect(last).toContain("Previous challenge");
  });
});

describe("Devices", () => {
  const devices = [
    { id: "d1", name: "Rafi laptop", createdAt: "2026-12-10T10:00:00.000Z", lastUsedAt: null },
    { id: "d2", name: "Desktop", createdAt: "2026-12-11T10:00:00.000Z", lastUsedAt: "2026-12-12T10:00:00.000Z" },
  ];
  it("lists each computer with a Remove button", () => {
    const html = renderToStaticMarkup(<Devices lang="en" devices={devices} />);
    expect(html).toContain("Rafi laptop");
    expect(html).toContain("Desktop");
    expect(html.match(/>Remove</g)).toHaveLength(2);
    expect(html).toContain("Never used");
    expect(html).toContain("Last used 12 Dec 2026");
  });
});

describe("normalizeUserCode", () => {
  it("accepts lowercase, spaces and the dash", () => {
    for (const typed of ["abcd-2345", "ABCD2345", " abcd 2345 ", "ab cd - 23 45"]) expect(normalizeUserCode(typed)).toBe("ABCD-2345");
  });
  it("leaves a wrong-length code readable instead of guessing", () => {
    expect(normalizeUserCode("abc")).toBe("ABC");
  });
});

describe("codeChars", () => {
  it("keeps letters and digits, uppercased, so a pasted ABCD-2345 fills all eight boxes", () => {
    expect(codeChars("abcd-2345")).toBe("ABCD2345");
    expect(codeChars(" ab cd 23 45 ")).toBe("ABCD2345");
  });
  it("stops at eight characters", () => {
    expect(codeChars("ABCD-2345-XYZ")).toBe("ABCD2345");
  });
});

describe("LinkForm", () => {
  const html = renderToStaticMarkup(<LinkForm lang="en" />);
  it("asks for the code in eight boxes, four, a dash, then four", () => {
    expect(html.match(/data-slot="code-slot"/g)).toHaveLength(8);
    expect(html.match(/data-slot="code-group"/g)).toHaveLength(2);
    expect(html).toContain('role="separator"');
  });
  it("keeps one real field named code, limited to eight characters", () => {
    expect(html.match(/<input/g)).toHaveLength(1);
    expect(html).toContain('name="code"');
    expect(html).toContain('maxLength="8"');
  });
});

describe("LinkReview", () => {
  const html = (deviceName: string) =>
    renderToStaticMarkup(<LinkReview lang="en" deviceName={deviceName} busy={false} onConfirm={() => {}} onCancel={() => {}} />);
  it("names the waiting computer and warns before anything is linked", () => {
    const out = html("Ann's PC");
    expect(out).toContain("Ann&#x27;s PC");
    expect(out).toContain("Only link it if you just ran the command yourself, on your own computer.");
    expect(out).toContain("Link this computer");
    expect(out).toContain("Cancel");
  });
  it("shows a hostile computer name as text, not markup", () => {
    expect(html("<img src=x onerror=alert(1)>")).not.toContain("<img");
  });
});

describe("removeErrorText", () => {
  it("shows the API's message when there is one, else the generic text", () => {
    expect(removeErrorText({ error: "Not found" }, "Couldn't remove it.")).toBe("Not found");
    expect(removeErrorText({}, "Couldn't remove it.")).toBe("Couldn't remove it.");
    expect(removeErrorText(null, "Couldn't remove it.")).toBe("Couldn't remove it.");
    expect(removeErrorText({ error: "" }, "Couldn't remove it.")).toBe("Couldn't remove it.");
  });
});

describe("ChallengeStatement live window", () => {
  const slug = "03-validate-input";
  const names = ch(slug).steps.map((s) => s.name);
  const live = (status: "running" | "passed" | "failed" | "stopped", checks: { name: string; ok: boolean; message: string }[], updatedAt = new Date().toISOString()) => ({
    status,
    checks,
    deviceName: "Rafi's laptop",
    startedAt: updatedAt,
    updatedAt,
  });
  const render = (deviceName: string | null, initialRun: ReturnType<typeof live> | null, initialNow = Date.now()) =>
    renderToStaticMarkup(<ChallengeStatement lang="en" challenge={ch(slug)} track={null} passedAt={null} deviceName={deviceName} initialRun={initialRun} initialNow={initialNow} />);

  it("without a linked computer it explains the first pass and labels the list Example", () => {
    const html = render(null, null);
    expect(html).toContain("link your computer");
    expect(html).toContain("Example");
    expect(html).not.toContain("Linked:");
    expect(html).toContain(`npx backstack-lab check ${slug}`);
  });
  it("with a linked computer it names it, and keeps the command", () => {
    const html = render("Rafi's laptop", null);
    expect(html).toContain("Linked: Rafi&#x27;s laptop");
    expect(html).toContain(`npx backstack-lab check ${slug}`);
    expect(html).not.toContain("Example");
  });
  it("with a run in progress it lists PASS, FAIL and pending rows and counts the passed ones", () => {
    const html = render("Rafi's laptop", live("running", [{ name: names[0]!, ok: true, message: "" }, { name: names[1]!, ok: true, message: "" }]));
    expect(html).toContain("PASS");
    expect(html).toContain("2 of 5 checks passed");
    expect(html).toContain("Waiting");
  });
  it("shows FAIL in words, not only colour", () => {
    const html = render("Rafi's laptop", live("failed", [{ name: names[0]!, ok: false, message: "POST /todos: got 500" }]));
    expect(html).toContain("FAIL");
    expect(html).toContain("POST /todos: got 500");
    expect(html).toContain("0 of 5 checks passed");
  });
  it("with a recent passed run it shows the result", () => {
    const html = render("Rafi's laptop", live("passed", names.map((name) => ({ name, ok: true, message: "" }))));
    expect(html).toContain("5 of 5 checks passed");
  });
  it("an old finished run goes back to the command with a Last run line", () => {
    const old = new Date(Date.now() - 30 * 60_000).toISOString();
    const html = render("Rafi's laptop", live("failed", [{ name: names[0]!, ok: false, message: "x" }], old));
    expect(html).toContain("Last run");
  });
  it("judges a run's age by the server clock, so a wrong clock on the learner's computer changes nothing", () => {
    const finished = "2020-01-01T00:00:00.000Z";
    const checks = names.map((name) => ({ name, ok: true, message: "" }));
    // The browser's clock says it is years later, but the server saw the run end one minute ago.
    const html = render("Rafi's laptop", live("passed", checks, finished), Date.parse(finished) + 60_000);
    expect(html).toMatch(/aria-label="Result"(?! inert)/); // the Result pane is the live one
    expect(html).not.toContain("Last run");
  });
});

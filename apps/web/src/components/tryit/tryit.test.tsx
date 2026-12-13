import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseTryIt } from "@/lib/tryit/schema";
import { LessonPre } from "./LessonPre";
import { TryPick } from "./TryPick";
import { TryText } from "./TryText";
import { TrySql } from "./TrySql";
import { afterCheck, canShowAnswer, optionState, type TryState } from "./tryState";

const pickYaml = `
kind: pick
title: Which code fits?
questions:
  - q: First question here?
    options: ["200 OK", "404 Not Found"]
    answer: 1
    why: Because it does not exist.
  - q: Second question here?
    options: ["201 Created", "204 No Content"]
    answer: 0
    why: A new thing exists.
`;

const jsonYaml = `
kind: json
title: Fix the JSON
task: Fix it.
start: '{ title: "Lajja" }'
expect: { title: "Lajja" }
`;

const sqlYaml = `
kind: sql
title: Write a query
intro: Query a small database.
setup: CREATE TABLE books (id INTEGER, title TEXT);
tasks:
  - task: List titles.
    answer: SELECT title FROM books
    hint: Select the title.
`;

describe("afterCheck", () => {
  const fresh: TryState = { wrong: 0, feedback: null };
  it("does not count an empty check as wrong", () => {
    const s = afterCheck(fresh, { ok: false, key: "try.empty" });
    expect(s.wrong).toBe(0);
    expect(s.feedback?.key).toBe("try.empty");
  });
  it("offers the answer after two wrong checks", () => {
    const wrong = { ok: false, key: "try.wrong" } as const;
    const one = afterCheck(fresh, wrong);
    expect(canShowAnswer(one)).toBe(false);
    expect(canShowAnswer(afterCheck(one, wrong))).toBe(true);
  });
  it("keeps the wrong count on a right check", () => {
    const s = afterCheck({ wrong: 1, feedback: null }, { ok: true, key: "try.right" });
    expect(s.wrong).toBe(1);
  });
  it("empty checks between wrong ones do not move the count", () => {
    let s = afterCheck(fresh, { ok: false, key: "try.wrong" });
    s = afterCheck(s, { ok: false, key: "try.empty" });
    expect(canShowAnswer(s)).toBe(false);
  });
});

describe("LessonPre", () => {
  it("renders a tryit fence as the Try it box, one question at a time", () => {
    const html = renderToStaticMarkup(
      <LessonPre>
        <code className="language-tryit">{pickYaml}</code>
      </LessonPre>,
    );
    expect(html).toContain("Try it");
    expect(html).toContain("Which code fits?");
    expect(html).toContain("First question here?");
    expect(html).not.toContain("Second question here?");
  });
  it("leaves other code blocks as a plain pre", () => {
    const html = renderToStaticMarkup(
      <LessonPre>
        <code className="language-js">x</code>
      </LessonPre>,
    );
    expect(html).toContain("<pre>");
    expect(html).toContain("x</code></pre>");
    expect(html).not.toContain("Try it");
  });
});

describe("Try it inputs", () => {
  it("TrySql starts with the button and no editor", () => {
    const html = renderToStaticMarkup(<TrySql spec={parseTryIt(sqlYaml) as never} />);
    expect(html).toContain("Start the database");
    expect(html).toContain("Downloads about 1 MB, once.");
    expect(html).not.toContain("<textarea");
  });
  it("TryText for json fills the textarea and turns off phone autocorrect", () => {
    const html = renderToStaticMarkup(<TryText spec={parseTryIt(jsonYaml) as never} />);
    expect(html).toContain("<textarea");
    expect(html).toContain("title: &quot;Lajja&quot;");
    expect(html.toLowerCase()).toContain('spellcheck="false"');
    expect(html.toLowerCase()).toContain('autocapitalize="off"');
    expect(html).toContain("Start over");
  });
});

describe("optionState", () => {
  it("never announces a rejected option as checked", () => {
    expect(optionState(null, 0, 0)).toEqual({ checked: false, tone: "wrong" });
    expect(optionState(null, 0, 1)).toEqual({ checked: false, tone: "idle" });
    expect(optionState(1, null, 1)).toEqual({ checked: true, tone: "right" });
  });
  it("renders no option checked before anything is picked", () => {
    const html = renderToStaticMarkup(<TryPick spec={parseTryIt(pickYaml) as never} />);
    expect(html).not.toContain('aria-checked="true"');
    expect(html).toContain('aria-checked="false"');
  });
});

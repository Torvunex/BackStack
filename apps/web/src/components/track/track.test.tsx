import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));

import { trackComponents, trackForPage } from "./trackMdx";
import { PracticeQuiz, quizFeedback } from "./PracticeQuiz";
import { ChallengeNote, challengeTitle } from "./ChallengeNote";
import { TrackChooser, chooseTrack } from "./TrackChooser";
import { TrackSections } from "./TrackSections";
import { PICKABLE_TRACKS } from "@backstack/shared";
import enMessages from "@/messages/en.json";

describe("trackComponents", () => {
  it("shows only the Node.js blocks on the Node.js track", () => {
    const { Code, Only } = trackComponents("node");
    expect(renderToStaticMarkup(<Code node><p>node code</p></Code>)).toBe("<p>node code</p>");
    expect(renderToStaticMarkup(<Code python><p>python code</p></Code>)).toBe("");
    expect(renderToStaticMarkup(<Only node><p>node prose</p></Only>)).toBe("<p>node prose</p>");
    expect(renderToStaticMarkup(<Only python><p>python prose</p></Only>)).toBe("");
  });
  it("shows only the Python blocks on the Python track", () => {
    const { Code, Only } = trackComponents("python");
    expect(renderToStaticMarkup(<Code node><p>node code</p></Code>)).toBe("");
    expect(renderToStaticMarkup(<Code python><p>python code</p></Code>)).toBe("<p>python code</p>");
    expect(renderToStaticMarkup(<Only node><p>node prose</p></Only>)).toBe("");
    expect(renderToStaticMarkup(<Only python><p>python prose</p></Only>)).toBe("<p>python prose</p>");
  });
  it("shows only the Go blocks on the Go track", () => {
    const { Code, Only } = trackComponents("go");
    expect(renderToStaticMarkup(<Code go><p>go code</p></Code>)).toBe("<p>go code</p>");
    expect(renderToStaticMarkup(<Only go><p>go prose</p></Only>)).toBe("<p>go prose</p>");
    expect(renderToStaticMarkup(<Code node><p>node code</p></Code>)).toBe("");
    expect(renderToStaticMarkup(<Code python><p>python code</p></Code>)).toBe("");
    expect(renderToStaticMarkup(<Only node><p>node prose</p></Only>)).toBe("");
    expect(renderToStaticMarkup(<Only python><p>python prose</p></Only>)).toBe("");
  });
  it("hides Go blocks on the other tracks", () => {
    for (const track of ["node", "python"] as const) {
      const { Code, Only } = trackComponents(track);
      expect(renderToStaticMarkup(<Code go><p>go code</p></Code>)).toBe("");
      expect(renderToStaticMarkup(<Only go><p>go prose</p></Only>)).toBe("");
    }
  });
});

describe("trackForPage", () => {
  it("treats an unknown or missing track as no track", () => {
    expect(trackForPage("unavailable")).toBeNull();
    expect(trackForPage(null)).toBeNull();
    expect(trackForPage("python")).toBe("python");
  });
});

describe("quizFeedback", () => {
  const q = { q: "Q?", options: ["a", "b"], answer: 1, why: "w" };
  it("says right for the answer and always explains why", () => {
    expect(quizFeedback(q, 1)).toEqual({ correct: true, why: "w" });
    expect(quizFeedback(q, 0)).toEqual({ correct: false, why: "w" });
  });
});

describe("PracticeQuiz", () => {
  const questions = [
    { q: "First?", options: ["a", "b"], answer: 0, why: "w1" },
    { q: "Second?", options: ["c", "d", "e"], answer: 2, why: "w2" },
  ];
  const html = renderToStaticMarkup(<PracticeQuiz lang="en" questions={questions} />);
  it("renders one labelled radio group per question", () => {
    expect(html.match(/role="radiogroup"/g)).toHaveLength(2);
    expect(html.match(/type="radio"/g)).toHaveLength(5);
    expect(html).toContain("First?");
  });
  it("says nothing is scored or saved, and never submits anything", () => {
    expect(html).toContain("Nothing is scored or saved.");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("action=");
  });
});

describe("ChallengeNote", () => {
  it("renders nothing without challenges", () => {
    expect(renderToStaticMarkup(<ChallengeNote lang="en" slugs={[]} />)).toBe("");
  });
  it("links each challenge to its Lab page under a Lab challenge heading", () => {
    const html = renderToStaticMarkup(<ChallengeNote lang="en" slugs={["01-health-check", "02-echo-json"]} />);
    expect(html).toContain("Lab challenge");
    expect(html).not.toContain("coming soon");
    expect(html).toContain('href="/lab/01-health-check"');
    expect(html).toContain('href="/lab/02-echo-json"');
    expect(html).toContain("Health check");
  });
  it("turns a slug into a readable title", () => {
    expect(challengeTitle("01-health-check")).toBe("Health check");
  });
});

describe("TrackChooser", () => {
  const props = { lang: "en" as const, lessonCount: 17, hours: 5 };
  it("marks the current track with a Your track tag, not a disabled button, and offers to switch", () => {
    const html = renderToStaticMarkup(<TrackChooser {...props} variant="cards" current="node" signedIn />);
    expect(html).toMatch(/<span[^>]*>Your track<\/span>/);
    expect(html).not.toMatch(/<button[^>]*>(?:<span[^>]*>)?Your track</);
    expect(html).not.toContain("disabled=\"\"");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain("Switch to Python");
    expect(html).not.toContain("Switch to Node.js");
    expect(html).toContain("17 lessons · about 5 hours");
  });
  it("offers both tracks when none is chosen", () => {
    const html = renderToStaticMarkup(<TrackChooser {...props} variant="cards" current={null} signedIn />);
    expect(html).toContain("Choose Node.js");
    expect(html).toContain("Choose Python");
  });
  it("renders one card per pickable track, so Go stays hidden", () => {
    const html = renderToStaticMarkup(<TrackChooser {...props} variant="cards" current={null} signedIn />);
    expect(html.match(/<h3/g)).toHaveLength(PICKABLE_TRACKS.length);
    for (const track of PICKABLE_TRACKS) expect(html).toContain(`>${enMessages[`track.${track}`]}</h3>`);
    expect(html).not.toContain("Choose Go");
  });
  it("sends signed-out visitors to sign up", () => {
    const html = renderToStaticMarkup(<TrackChooser {...props} variant="cards" current={null} signedIn={false} />);
    expect(html.match(/href="\/register\?next=\/learn"/g)).toHaveLength(2);
    expect(html).not.toContain("<button");
  });
  it("says when the track could not be loaded, and still offers both tracks", () => {
    const note = "We couldn&#x27;t load your track just now. Pick it again, or refresh in a moment.";
    for (const variant of ["cards", "prompt"] as const) {
      const html = renderToStaticMarkup(<TrackChooser {...props} variant={variant} current={null} signedIn unavailable />);
      expect(html).toContain(note);
      expect(html).toContain("role=\"note\"");
      expect(html.indexOf(note)).toBeLessThan(html.indexOf("Choose Node.js"));
      expect(html).toContain("Choose Python");
    }
    expect(renderToStaticMarkup(<TrackChooser {...props} variant="cards" current={null} signedIn />)).not.toContain("couldn");
  });
  it("prompts with two buttons", () => {
    const html = renderToStaticMarkup(<TrackChooser {...props} variant="prompt" current={null} signedIn />);
    expect(html).toContain("Choose your track to read this lesson");
    expect(html.match(/<button/g)).toHaveLength(2);
  });
});

describe("chooseTrack", () => {
  it("is true only when the API accepts the choice", async () => {
    expect(await chooseTrack("node", async () => ({ status: 200, ok: true, data: { track: "node" } }))).toBe(true);
    expect(await chooseTrack("node", async () => ({ status: 400, ok: false, data: null }))).toBe(false);
    expect(await chooseTrack("node", async () => { throw new Error("net"); })).toBe(false);
  });
  it("saves the choice with PUT /api/v1/tracks/me", async () => {
    const request = vi.fn(async () => ({ status: 200, ok: true, data: { track: "python" } }));
    await chooseTrack("python", request);
    expect(request).toHaveBeenCalledWith("/api/v1/tracks/me", { method: "PUT", body: { track: "python" } });
  });
});

describe("TrackSections beyond section 6", () => {
  const q = { q: "Q?", options: ["a", "b"], answer: 0, why: "w" };
  const lesson = (slug: string, order: number, section: 7 | 8) => ({
    slug, order, section, title: { en: slug }, summary: "s", estimatedMinutes: 10, quiz: [q, q],
  });
  it("shows the Intermediate and Advanced headings", () => {
    const html = renderToStaticMarkup(
      <TrackSections lang="en" lessons={[lesson("18-a", 1, 7), lesson("29-b", 2, 8)]} progress={null} />,
    );
    expect(html).toContain("Section 7 · Intermediate");
    expect(html).toContain("Section 8 · Advanced");
  });
  it("the chooser lead does not hard-code a lesson count", () => {
    expect(enMessages["track.chooseLead"]).not.toMatch(/\d+ lessons/);
  });
});

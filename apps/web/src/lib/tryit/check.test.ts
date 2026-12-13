import { describe, expect, it } from "vitest";
import type { CookieSpec, JsonSpec, RequestSpec, RouteSpec } from "./schema";
import { checkText, modelAnswer, normalizeQuotes, startText, taskCount, taskText } from "./check";

const request: RequestSpec = {
  kind: "request",
  title: "Write a request",
  task: "Ask for book 7 as JSON.",
  method: "GET",
  path: "/books/7",
  methodHint: "Reading data uses GET.",
  pathHint: "The path names book 7.",
  headers: [
    { name: "Host", contains: "library.example", hint: "Say which site you are asking." },
    { name: "Accept", contains: "application/json", hint: "Ask for JSON with Accept." },
  ],
};

const route: RouteSpec = {
  kind: "route",
  title: "Pick the route",
  tasks: [
    { task: "Delete book 3.", methods: ["DELETE"], path: "/books/3", hint: "Deleting uses DELETE.", why: "DELETE removes it." },
    { task: "Update book 2.", methods: ["PATCH", "PUT"], path: "/books/2", hint: "Updating uses PATCH or PUT." },
  ],
};

const brokenJson = `{
  title: 'Lajja',
  author: 'Taslima Nasrin',
  year: 1994,
}`;
const namesQuoted = `{
  "title": 'Lajja',
  "author": 'Taslima Nasrin',
  "year": 1994,
}`;
const quotesFixed = `{
  "title": "Lajja",
  "author": "Taslima Nasrin",
  "year": 1994,
}`;
const fixedJson = `{
  "title": "Lajja",
  "author": "Taslima Nasrin",
  "year": 1994
}`;

const json: JsonSpec = {
  kind: "json",
  title: "Fix the JSON",
  task: "Make it valid JSON.",
  start: brokenJson,
  expect: { title: "Lajja", author: "Taslima Nasrin", year: 1994, inPrint: true },
};

const cookie: CookieSpec = {
  kind: "cookie",
  title: "Set a cookie",
  task: "Write a safe session cookie.",
  name: "session",
  value: "abc123",
  sameSite: ["Lax", "Strict"],
};

describe("normalizeQuotes", () => {
  it("turns curly quotes into straight ones", () => {
    expect(normalizeQuotes("“a” „b” ‘c’")).toBe("\"a\" \"b\" 'c'");
  });
});

describe("text spec helpers", () => {
  it("counts tasks", () => {
    expect(taskCount(route)).toBe(2);
    expect(taskCount(request)).toBe(1);
    expect(taskCount(json)).toBe(1);
    expect(taskCount(cookie)).toBe(1);
  });
  it("gives task text", () => {
    expect(taskText(route, 1)).toBe("Update book 2.");
    expect(taskText(request, 0)).toBe("Ask for book 7 as JSON.");
  });
  it("gives start text only for json", () => {
    expect(startText(json, 0)).toBe(brokenJson);
    expect(startText(request, 0)).toBe("");
    expect(startText(route, 0)).toBe("");
    expect(startText(cookie, 0)).toBe("");
  });
});

describe("modelAnswer passes its own check", () => {
  it("request", () => {
    expect(modelAnswer(request, 0)).toBe("GET /books/7 HTTP/1.1\nHost: library.example\nAccept: application/json");
    expect(checkText(request, 0, modelAnswer(request, 0)).ok).toBe(true);
  });
  it("route", () => {
    expect(modelAnswer(route, 1)).toBe("PATCH /books/2");
    expect(checkText(route, 0, modelAnswer(route, 0)).ok).toBe(true);
    expect(checkText(route, 1, modelAnswer(route, 1)).ok).toBe(true);
  });
  it("json", () => {
    expect(checkText(json, 0, modelAnswer(json, 0)).ok).toBe(true);
  });
  it("cookie", () => {
    expect(modelAnswer(cookie, 0)).toBe("Set-Cookie: session=abc123; HttpOnly; Secure; SameSite=Lax");
    expect(checkText(cookie, 0, modelAnswer(cookie, 0)).ok).toBe(true);
  });
});

describe("empty input", () => {
  for (const [name, spec] of [["request", request], ["route", route], ["json", json], ["cookie", cookie]] as const) {
    it(name, () => {
      expect(checkText(spec, 0, "  \n ")).toEqual({ ok: false, key: "try.empty" });
    });
  }
});

describe("request", () => {
  it("accepts lowercase, CRLF, case-insensitive headers and trailing blank lines", () => {
    const r = checkText(request, 0, "get /books/7\r\nhost: Library.Example\r\nACCEPT: application/json\r\n\r\n");
    expect(r).toEqual({ ok: true, key: "try.request.ok" });
  });
  it("accepts HTTP version and extra headers", () => {
    const r = checkText(request, 0, "GET /books/7 HTTP/1.1\nHost: library.example\nUser-Agent: curl\nAccept: application/json");
    expect(r.ok).toBe(true);
  });
  it("accepts leading blank lines and extra spaces", () => {
    expect(checkText(request, 0, "\n\n  GET   /books/7  \n  Host:  library.example \nAccept: application/json").ok).toBe(true);
  });
  it("accepts a header value that merely contains the text", () => {
    expect(checkText(request, 0, "GET /books/7\nHost: library.example\nAccept: application/json, text/plain").ok).toBe(true);
  });
  it("reports a wrong method with its hint", () => {
    expect(checkText(request, 0, "POST /books/7\nHost: library.example\nAccept: application/json")).toEqual({
      ok: false,
      key: "try.request.method",
      hint: "Reading data uses GET.",
    });
  });
  it("accepts a trailing slash, a query and a full URL as the path", () => {
    const h = "\nHost: library.example\nAccept: application/json";
    expect(checkText(request, 0, "GET /books/7/" + h).ok).toBe(true);
    expect(checkText(request, 0, "GET /books/7?x=1" + h).ok).toBe(true);
    expect(checkText(request, 0, "GET http://library.example/books/7" + h).ok).toBe(true);
  });
  it("reports a wrong path with its hint", () => {
    expect(checkText(request, 0, "GET /books/8\nHost: library.example\nAccept: application/json")).toEqual({
      ok: false,
      key: "try.request.path",
      hint: "The path names book 7.",
    });
  });
  it("reports a missing header with that header's hint", () => {
    expect(checkText(request, 0, "GET /books/7\nHost: library.example")).toEqual({
      ok: false,
      key: "try.request.header",
      hint: "Ask for JSON with Accept.",
    });
  });
  it("reports a header whose value is wrong", () => {
    const r = checkText(request, 0, "GET /books/7\nHost: library.example\nAccept: text/html");
    expect(r).toMatchObject({ ok: false, key: "try.request.header", hint: "Ask for JSON with Accept." });
  });
  it("treats curly quotes as straight in the path", () => {
    const quoted: RequestSpec = { ...request, path: "/search?q='x'", headers: [] };
    expect(checkText(quoted, 0, "GET /search?q=‘x’").ok).toBe(true);
  });
  it("needs only a correct method and path when there are no headers", () => {
    expect(checkText({ ...request, headers: [] }, 0, "GET /books/7").ok).toBe(true);
  });
});

describe("route", () => {
  it("accepts lowercase method and trailing slash", () => {
    expect(checkText(route, 0, "delete /books/3/")).toEqual({ ok: true, key: "try.right", why: "DELETE removes it." });
  });
  it("accepts a full URL", () => {
    expect(checkText(route, 0, "DELETE https://library.example/books/3").ok).toBe(true);
  });
  it("accepts a full URL with a trailing slash and query", () => {
    expect(checkText(route, 0, "DELETE https://library.example/books/3/?x=1").ok).toBe(true);
  });
  it("accepts extra spaces and blank lines", () => {
    expect(checkText(route, 0, "\n  DELETE   /books/3  \n").ok).toBe(true);
  });
  it("accepts CRLF", () => {
    expect(checkText(route, 0, "DELETE /books/3\r\n").ok).toBe(true);
  });
  it("ignores a query or fragment on a relative path", () => {
    expect(checkText(route, 0, "DELETE /books/3?force=1").ok).toBe(true);
    expect(checkText(route, 0, "DELETE /books/3#top").ok).toBe(true);
  });
  it("accepts a scheme-less host with and without a port", () => {
    expect(checkText(route, 0, "DELETE localhost:3000/books/3").ok).toBe(true);
    expect(checkText(route, 0, "DELETE library.example/books/3").ok).toBe(true);
  });
  it("treats a host-less path without a leading slash as a path", () => {
    expect(checkText(route, 0, "DELETE books/3").ok).toBe(true);
    const list: RouteSpec = { kind: "route", title: "t", tasks: [{ task: "x", methods: ["GET"], path: "/books", hint: "h" }] };
    expect(checkText(list, 0, "GET books").ok).toBe(true);
    expect(checkText(list, 0, "GET books/").ok).toBe(true);
    expect(checkText(request, 0, "GET books/7 HTTP/1.1\nHost: library.example\nAccept: application/json").ok).toBe(true);
  });
  it("still rejects a wrong path behind a host", () => {
    expect(checkText(route, 0, "DELETE localhost:3000/books/4").ok).toBe(false);
  });
  it("accepts either method when several are allowed", () => {
    expect(checkText(route, 1, "PATCH /books/2").ok).toBe(true);
    expect(checkText(route, 1, "PUT /books/2").ok).toBe(true);
  });
  it("leaves why undefined when the task has none", () => {
    expect(checkText(route, 1, "PUT /books/2")).toEqual({ ok: true, key: "try.right", why: undefined });
  });
  it("fails a wrong method with the task hint", () => {
    expect(checkText(route, 0, "GET /books/3")).toEqual({ ok: false, key: "try.route.wrong", hint: "Deleting uses DELETE." });
  });
  it("fails a wrong path with the task hint", () => {
    expect(checkText(route, 0, "DELETE /books/4")).toEqual({ ok: false, key: "try.route.wrong", hint: "Deleting uses DELETE." });
  });
  it("fails a method with no path", () => {
    expect(checkText(route, 0, "DELETE").ok).toBe(false);
  });
  it("keeps the root path", () => {
    const root: RouteSpec = { kind: "route", title: "t", tasks: [{ task: "x", methods: ["GET"], path: "/", hint: "h" }] };
    expect(checkText(root, 0, "GET /").ok).toBe(true);
    expect(checkText(root, 0, "GET https://library.example").ok).toBe(true);
  });
});

describe("json", () => {
  it("flags unquoted names on the broken start", () => {
    expect(checkText(json, 0, startText(json, 0))).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.quoteNames" });
  });
  it("then flags single quotes", () => {
    expect(checkText(json, 0, namesQuoted)).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.singleQuotes" });
  });
  it("then flags the trailing comma", () => {
    expect(checkText(json, 0, quotesFixed)).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.trailingComma" });
  });
  it("accepts the fixed text when it matches expect", () => {
    const spec: JsonSpec = { ...json, expect: { title: "Lajja", author: "Taslima Nasrin", year: 1994 } };
    expect(checkText(spec, 0, fixedJson)).toEqual({ ok: true, key: "try.json.ok" });
  });
  it("ignores object key order", () => {
    const spec: JsonSpec = { ...json, expect: { title: "Lajja", author: "Taslima Nasrin", year: 1994 } };
    expect(checkText(spec, 0, '{"year":1994,"author":"Taslima Nasrin","title":"Lajja"}').ok).toBe(true);
  });
  it("is order-sensitive for arrays", () => {
    const spec: JsonSpec = { ...json, expect: { a: [1, 2] } };
    expect(checkText(spec, 0, '{"a":[1,2]}').ok).toBe(true);
    expect(checkText(spec, 0, '{"a":[2,1]}')).toEqual({ ok: false, key: "try.json.changed" });
  });
  it("reports valid but different JSON as changed", () => {
    expect(checkText(json, 0, '{"title":"Lajja","author":"Taslima Nasrin","year":1994}')).toEqual({ ok: false, key: "try.json.changed" });
  });
  it("distinguishes null, arrays and objects", () => {
    expect(checkText({ ...json, expect: null }, 0, "null").ok).toBe(true);
    expect(checkText({ ...json, expect: {} }, 0, "[]").ok).toBe(false);
    expect(checkText({ ...json, expect: [] }, 0, "{}").ok).toBe(false);
  });
  it("ignores non-breaking spaces and a leading BOM", () => {
    const spec: JsonSpec = { ...json, expect: { a: 1 } };
    expect(checkText(spec, 0, '﻿{"a": 1}').ok).toBe(true);
  });
  it("flags curly quotes first", () => {
    expect(checkText(json, 0, "{“title”: “Lajja”}")).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.curlyQuotes" });
  });
  it("flags unquoted names on one line", () => {
    expect(checkText(json, 0, '{title: "Lajja"}')).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.quoteNames" });
    expect(checkText(json, 0, '{"a": 1, title: 2}')).toMatchObject({ hintKey: "try.json.hint.quoteNames" });
  });
  it("falls back to the generic hint", () => {
    expect(checkText(json, 0, '{"title": "Lajja"')).toMatchObject({ ok: false, key: "try.json.invalid", hintKey: "try.json.hint.generic" });
  });
});

describe("cookie", () => {
  it("accepts lowercase attributes, an '=' in the value and extra attributes", () => {
    expect(checkText(cookie, 0, "session=abc=; samesite=strict; secure; httponly; Path=/")).toEqual({ ok: true, key: "try.cookie.ok" });
  });
  it("accepts a Set-Cookie prefix", () => {
    expect(checkText(cookie, 0, "Set-Cookie: session=x; HttpOnly; Secure; SameSite=Lax").ok).toBe(true);
    expect(checkText(cookie, 0, "SET-COOKIE:session=x; HttpOnly; Secure; SameSite=Lax").ok).toBe(true);
  });
  it("accepts CRLF and surrounding blank lines", () => {
    expect(checkText(cookie, 0, "\r\nsession=x; HttpOnly; Secure; SameSite=Lax\r\n").ok).toBe(true);
  });
  it("accepts curly quotes in the value", () => {
    expect(checkText(cookie, 0, "session=“x”; HttpOnly; Secure; SameSite=Lax").ok).toBe(true);
  });
  it("flags missing HttpOnly", () => {
    expect(checkText(cookie, 0, "session=x; Secure; SameSite=Lax")).toMatchObject({ ok: false, key: "try.wrong", hintKey: "try.cookie.hint.httpOnly" });
  });
  it("flags missing Secure", () => {
    expect(checkText(cookie, 0, "session=x; HttpOnly; SameSite=Lax")).toMatchObject({ ok: false, key: "try.wrong", hintKey: "try.cookie.hint.secure" });
  });
  it("flags missing SameSite", () => {
    expect(checkText(cookie, 0, "session=x; HttpOnly; Secure")).toMatchObject({ ok: false, key: "try.wrong", hintKey: "try.cookie.hint.sameSite" });
  });
  it("flags a SameSite value that is not allowed", () => {
    expect(checkText(cookie, 0, "session=x; HttpOnly; Secure; SameSite=None")).toMatchObject({ ok: false, key: "try.wrong", hintKey: "try.cookie.hint.sameSiteValue" });
  });
  it("gives a quotes hint for a quoted SameSite value, but does not accept it", () => {
    expect(checkText(cookie, 0, 'session=x; HttpOnly; Secure; SameSite="lax"')).toMatchObject({ ok: false, key: "try.wrong", hintKey: "try.cookie.hint.quotes" });
    expect(checkText(cookie, 0, "session=x; HttpOnly; Secure; SameSite=“Lax”")).toMatchObject({ ok: false, hintKey: "try.cookie.hint.quotes" });
  });
  it("flags the wrong cookie name with the name as a param", () => {
    expect(checkText(cookie, 0, "token=x; HttpOnly; Secure; SameSite=Lax")).toEqual({ ok: false, key: "try.cookie.name", params: { name: "session" } });
  });
  it("flags an empty value", () => {
    expect(checkText(cookie, 0, "session=; HttpOnly; Secure; SameSite=Lax")).toMatchObject({ ok: false, key: "try.cookie.name" });
  });
  it("flags a missing '='", () => {
    expect(checkText(cookie, 0, "session; HttpOnly; Secure; SameSite=Lax")).toMatchObject({ ok: false, key: "try.cookie.name" });
  });
  it("does not mistake an attribute lookalike for HttpOnly", () => {
    expect(checkText(cookie, 0, "session=x; HttpOnlyish; Secure; SameSite=Lax")).toMatchObject({ hintKey: "try.cookie.hint.httpOnly" });
  });
});

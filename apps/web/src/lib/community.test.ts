import { describe, expect, it } from "vitest";
import { parseCommunityUrl } from "./community";

describe("parseCommunityUrl", () => {
  it.each([undefined, "", "  ", "discord.gg/x", "javascript:alert(1)", "http://discord.gg/x"])("treats %j as unset", (raw) => {
    expect(parseCommunityUrl(raw)).toBeNull();
  });
  it("trims a valid https link", () => {
    expect(parseCommunityUrl(" https://discord.gg/abc ")).toBe("https://discord.gg/abc");
  });
});

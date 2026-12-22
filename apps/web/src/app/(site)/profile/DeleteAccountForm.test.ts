import { describe, expect, it, vi } from "vitest";
import { submitDelete } from "./DeleteAccountForm";

describe("submitDelete", () => {
  it("asks for the password without calling the API when it is empty", async () => {
    const request = vi.fn();
    expect(await submitDelete("", request)).toBe("empty");
    expect(request).not.toHaveBeenCalled();
  });
  it("sends the password to the delete route", async () => {
    const request = vi.fn(async () => ({ status: 204 }));
    await submitDelete("my-password-1", request);
    expect(request).toHaveBeenCalledWith("/api/v1/auth/delete", { method: "POST", body: { password: "my-password-1" } });
  });
  it("maps 204 to done, 400 to wrong, 429 to limited, anything else to an error", async () => {
    expect(await submitDelete("p", async () => ({ status: 204 }))).toBe("done");
    expect(await submitDelete("p", async () => ({ status: 400 }))).toBe("wrong");
    expect(await submitDelete("p", async () => ({ status: 429 }))).toBe("limited");
    expect(await submitDelete("p", async () => ({ status: 500 }))).toBe("error");
    expect(await submitDelete("p", async () => { throw new Error("net"); })).toBe("error");
  });
});

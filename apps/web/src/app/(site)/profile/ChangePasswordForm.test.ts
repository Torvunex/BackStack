import { describe, expect, it, vi } from "vitest";
import { submitChange } from "./ChangePasswordForm";

const ok = { current: "oldpassword1", password: "longenough1", repeat: "longenough1" };

describe("submitChange", () => {
  it("reports mismatched passwords without calling the API", async () => {
    const request = vi.fn();
    expect(await submitChange({ ...ok, repeat: "different22" }, request)).toBe("mismatch");
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects a new password outside 10-128 characters without calling the API", async () => {
    const request = vi.fn();
    expect(await submitChange({ ...ok, password: "short", repeat: "short" }, request)).toBe("length");
    expect(await submitChange({ ...ok, password: "x".repeat(129), repeat: "x".repeat(129) }, request)).toBe("length");
    expect(request).not.toHaveBeenCalled();
  });
  it("sends both passwords", async () => {
    const request = vi.fn(async () => ({ status: 204, ok: true, data: null }));
    await submitChange(ok, request);
    expect(request).toHaveBeenCalledWith("/api/v1/auth/password/change", {
      method: "POST",
      body: { currentPassword: "oldpassword1", newPassword: "longenough1" },
    });
  });
  it("maps 204 to done, 400 to wrong, and anything else to an error", async () => {
    expect(await submitChange(ok, async () => ({ status: 204, ok: true, data: null }))).toBe("done");
    expect(await submitChange(ok, async () => ({ status: 400, ok: false, data: null }))).toBe("wrong");
    expect(await submitChange(ok, async () => ({ status: 429, ok: false, data: null }))).toBe("error");
    expect(await submitChange(ok, async () => { throw new Error("net"); })).toBe("error");
  });
});

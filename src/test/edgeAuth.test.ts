import { describe, expect, it, vi } from "vitest";
import { requireUser } from "../../supabase/functions/_shared/require-user";

describe("AI endpoint authentication", () => {
  it("denies requests without a Bearer token before verification", async () => {
    const verify = vi.fn();
    expect(await requireUser(new Request("https://example.test"), verify)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });
  it("denies the anonymous API token when Auth reports no user", async () => {
    const verify = vi.fn().mockResolvedValue({ data: { user: null }, error: new Error("invalid") });
    expect(await requireUser(new Request("https://example.test", { headers: { Authorization: "Bearer anon-key" } }), verify)).toBeNull();
  });
  it("accepts only the identity returned by server verification", async () => {
    const verify = vi.fn().mockResolvedValue({ data: { user: { id: "verified-user" } }, error: null });
    expect(await requireUser(new Request("https://example.test", { headers: { Authorization: "Bearer session-token" } }), verify)).toBe("verified-user");
    expect(verify).toHaveBeenCalledWith("session-token");
  });
  it("fails closed when verification throws rather than leaking an exception", async () => {
    const verify = vi.fn().mockRejectedValue(new Error("unavailable"));
    expect(await requireUser(new Request("https://example.test", { headers: { Authorization: "Bearer invalid" } }), verify)).toBeNull();
  });
});
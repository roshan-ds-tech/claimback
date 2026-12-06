import { afterEach, describe, expect, it, vi } from "vitest";
import { env, features, requireEnv } from "@/lib/infra/env";

afterEach(() => vi.unstubAllEnvs());

describe("server settings", () => {
  it("ignores a malformed setting on its own and keeps the rest", () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-123456");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "not a url");
    vi.stubEnv("SMTP_PORT", "587");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const e = env();
    expect(e.NEXT_PUBLIC_SITE_URL).toBeUndefined();
    expect(e.GEMINI_API_KEY).toBe("test-key-123456");
    expect(e.SMTP_PORT).toBe(587); // numbers arrive as numbers
    expect(JSON.parse(error.mock.calls[0][0] as string)).toMatchObject({
      msg: "invalid env",
      vars: "NEXT_PUBLIC_SITE_URL",
    });
    expect(String(error.mock.calls[0][0])).not.toContain("not a url"); // names only, never values
    error.mockRestore();
  });

  it("sees a changed setting, and treats empty values as missing", () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(features().gemini).toBe(false);
    vi.stubEnv("GEMINI_API_KEY", "another-key-123456");
    expect(features().gemini).toBe(true);
  });

  it("requireEnv names what is missing", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(() => requireEnv("RESEND_API_KEY")).toThrow("RESEND_API_KEY is not set");
  });
});

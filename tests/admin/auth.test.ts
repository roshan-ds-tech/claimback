import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const { checkPassword, newSession, validSession, adminEnabled } = await import("@/lib/admin/auth");

describe("admin sign-in", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off until a strong ADMIN_PASSWORD is set", () => {
    vi.stubEnv("ADMIN_PASSWORD", "short");
    expect(adminEnabled()).toBe(false);
    expect(checkPassword("short")).toBe(false);
  });

  it("accepts only the exact password", () => {
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery");
    expect(checkPassword("correct-horse-battery")).toBe(true);
    expect(checkPassword("correct-horse-batter")).toBe(false);
    expect(checkPassword("")).toBe(false);
  });

  it("issues sessions that expire, can't be forged, and die when the password changes", () => {
    vi.stubEnv("ADMIN_PASSWORD", "correct-horse-battery");
    const now = 1_000_000;
    const s = newSession(now);
    expect(validSession(s.value, now + 1000)).toBe(true);
    expect(validSession(s.value, now + 13 * 3_600_000)).toBe(false); // 12 h lifetime
    const [exp, mac] = s.value.split(".");
    expect(validSession(`${Number(exp) + 999_999}.${mac}`, now)).toBe(false); // extended expiry
    expect(validSession("9999999999999.forged", now)).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", "a-different-password");
    expect(validSession(s.value, now + 1000)).toBe(false);
  });
});

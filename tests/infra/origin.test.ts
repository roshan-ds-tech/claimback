import { describe, expect, it } from "vitest";

import { isSameOrigin } from "@/lib/infra/origin";

describe("CSRF origin check", () => {
  const h = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("allows same-origin and rejects other origins", () => {
    expect(isSameOrigin(h({ origin: "https://claimback.app", host: "claimback.app" }))).toBe(true);
    expect(isSameOrigin(h({ origin: "https://evil.example", host: "claimback.app" }))).toBe(false);
    expect(
      isSameOrigin(h({ origin: "https://claimback.app", host: "internal", "x-forwarded-host": "claimback.app" })),
    ).toBe(true);
  });
  it("without an Origin header, needs Sec-Fetch-Site: same-origin", () => {
    expect(isSameOrigin(h({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOrigin(h({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isSameOrigin(h({}))).toBe(false);
  });
});

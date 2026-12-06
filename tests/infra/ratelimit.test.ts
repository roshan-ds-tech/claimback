import { describe, expect, it } from "vitest";

import { SlidingWindowLimiter, clientIp, rateHeaders } from "@/lib/infra/ratelimit";

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, tick: (ms: number) => (t += ms) };
};

describe("rate limiter", () => {
  it("allows the limit per window, then blocks with Retry-After, then frees up", () => {
    const c = clock();
    const l = new SlidingWindowLimiter(3, 60_000, c.now);
    expect([1, 2, 3].map(() => l.check("ip").ok)).toEqual([true, true, true]);
    const r = l.check("ip");
    expect(r.ok).toBe(false);
    expect(rateHeaders(r)["Retry-After"]).toBe("60");
    expect(l.check("other-ip").ok).toBe(true); // keys are independent
    c.tick(60_000);
    expect(l.check("ip").ok).toBe(true);
  });

  it("takes the client IP from the first trusted proxy header", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8", "x-forwarded-for": "1.2.3.4" }))).toBe("5.6.7.8");
  });
});

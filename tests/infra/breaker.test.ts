import { describe, expect, it, vi } from "vitest";
import { CircuitBreaker, CircuitOpenError } from "@/lib/infra/breaker";

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, tick: (ms: number) => (t += ms) };
};
/** A call that fails the way a down service does (HTTP 503). */
const boom = () => Promise.reject(Object.assign(new Error("503"), { status: 503 }));

describe("circuit breaker", () => {
  it("opens after the threshold, fails fast, then half-opens and closes on success", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", { failureThreshold: 3, windowMs: 10_000, cooldownMs: 5_000, now: c.now });
    for (let i = 0; i < 3; i++) await expect(b.exec(boom)).rejects.toThrow("503");
    expect(b.snapshot().state).toBe("open");
    const fn = vi.fn(async () => "ok");
    await expect(b.exec(fn)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(fn).not.toHaveBeenCalled(); // no call reaches the dead service
    c.tick(5_000);
    expect(b.snapshot().state).toBe("half_open");
    await expect(b.exec(fn)).resolves.toBe("ok");
    expect(b.snapshot().state).toBe("closed");
  });

  it("re-opens when the half-open trial fails", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", { failureThreshold: 1, cooldownMs: 1_000, now: c.now });
    await expect(b.exec(boom)).rejects.toThrow();
    c.tick(1_000);
    await expect(b.exec(boom)).rejects.toThrow("503");
    expect(b.snapshot().state).toBe("open");
  });

  it("only counts failures inside the window, and ignores errors that aren't the service's fault", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", {
      failureThreshold: 2,
      windowMs: 1_000,
      now: c.now,
      isFailure: (e) => (e as { status?: number }).status !== 404,
    });
    await expect(b.exec(boom)).rejects.toThrow();
    c.tick(2_000);
    await expect(b.exec(boom)).rejects.toThrow();
    expect(b.snapshot().state).toBe("closed");
    const nf = () => Promise.reject(Object.assign(new Error("404"), { status: 404 }));
    for (let i = 0; i < 5; i++) await expect(b.exec(nf)).rejects.toThrow("404");
    expect(b.snapshot().state).toBe("closed");
  });
});

it("admits another half-open trial after a non-service error", async () => {
  const c = clock();
  const breaker = new CircuitBreaker("trial", {
    failureThreshold: 1,
    cooldownMs: 100,
    now: c.now,
    isFailure: (e) => (e as Error).message === "503",
  });
  await expect(breaker.exec(boom)).rejects.toThrow("503");
  c.tick(100);
  await expect(
    breaker.exec(async () => {
      throw new Error("bad request");
    }),
  ).rejects.toThrow("bad request");
  expect(breaker.snapshot().state).toBe("half_open");
  await expect(breaker.exec(async () => "ok")).resolves.toBe("ok");
  expect(breaker.snapshot().state).toBe("closed");
});

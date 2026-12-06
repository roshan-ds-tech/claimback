import { describe, expect, it, vi } from "vitest";

import { TtlCache, hashKey } from "@/lib/infra/cache";

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, tick: (ms: number) => (t += ms) };
};

describe("ttl cache", () => {
  it("expires entries, evicts least recently used, and loads a missing key once", async () => {
    const c = clock();
    const cache = new TtlCache<number>(2, 1_000, c.now);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.get("a"); // a is now most recent
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    c.tick(1_000);
    expect(cache.get("a")).toBeUndefined();

    const load = vi.fn(async () => 42);
    const all = await Promise.all([cache.getOrLoad("x", load), cache.getOrLoad("x", load), cache.getOrLoad("x", load)]);
    expect(all).toEqual([42, 42, 42]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not cache a failed load", async () => {
    const cache = new TtlCache<number>(5, 1_000);
    await expect(cache.getOrLoad("k", () => Promise.reject(new Error("x")))).rejects.toThrow();
    await expect(cache.getOrLoad("k", async () => 7)).resolves.toBe(7);
  });

  it("hashKey is stable and separates different text", () => {
    expect(hashKey("pre-existing disease")).toBe(hashKey("pre-existing disease"));
    expect(hashKey("pre-existing disease")).not.toBe(hashKey("pre-existing diseases"));
  });
});

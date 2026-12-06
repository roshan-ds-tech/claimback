import { describe, expect, it } from "vitest";

import { decide, ROUTES } from "@/lib/infra/gateway";

describe("api gateway", () => {
  const id = "267db8d1-33e2-4315-a295-9a649cbdf843";
  const h = (o: Record<string, string> = {}) =>
    new Headers({ "x-real-ip": `9.9.9.${Math.floor(Math.random() * 250)}`, ...o });

  it("routes known paths, rejects unknown ones and wrong methods", () => {
    expect(decide("GET", `/api/cases/${id}`, h()).ok).toBe(true);
    expect(decide("GET", "/api/nope", h())).toMatchObject({ ok: false, status: 404 });
    expect(decide("PUT", `/api/cases/${id}`, h())).toMatchObject({
      ok: false,
      status: 405,
      headers: { allow: "GET, DELETE" },
    });
    expect(decide("GET", "/api/cases/not-a-uuid", h())).toMatchObject({ ok: false, status: 404 });
  });

  it("rewrites the versioned path /api/v1 to the handlers", () => {
    const d = decide("POST", `/api/v1/cases/${id}/analyze`, h());
    expect(d).toMatchObject({ ok: true, rewrite: `/api/cases/${id}/analyze` });
  });

  it("rejects oversized bodies before the handler runs", () => {
    expect(decide("POST", "/api/cases", h({ "content-length": String(1024 * 1024) }))).toMatchObject({
      ok: false,
      status: 413,
    });
  });

  it("rate limits AI routes per IP and never limits health probes", () => {
    const ip = h({ "x-real-ip": "7.7.7.7" });
    const results = Array.from({ length: 13 }, () => decide("POST", `/api/cases/${id}/analyze`, ip));
    expect(results.slice(0, 12).every((r) => r.ok)).toBe(true);
    expect(results[12]).toMatchObject({ ok: false, status: 429 });
    expect(Array.from({ length: 500 }, () => decide("GET", "/api/health/ready", ip).ok).every(Boolean)).toBe(true);
  });

  it("covers every route handler in app/api", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((f) =>
        statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : f === "route.ts" ? [d] : [],
      );
    const paths = walk("app/api").map((d) => d.replace(/^app/, "").replace("[id]", id).replace("[slug]", "strong"));
    for (const p of paths)
      expect(
        ROUTES.some((r) => r.pattern.test(p)),
        p,
      ).toBe(true);
  });
});

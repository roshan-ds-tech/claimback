import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("structured logs", () => {
  it("writes one JSON line per event with the request id and route", async () => {
    const { logger, requestId, errMessage } = await import("@/lib/infra/log");
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger("rid1", "/api/x").warn("slow", { ms2: 1 });
    const line = JSON.parse(spy.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "warn", rid: "rid1", route: "/api/x", msg: "slow", ms2: 1 });
    spy.mockRestore();
    expect(requestId(new Headers({ "x-vercel-id": "bom1::abc123" }))).toBe("abc123");
    expect(errMessage(new Error("x".repeat(500)))).toHaveLength(300);
  });

  it("module-level logs use the same JSON line, at the right console level", async () => {
    const { log } = await import("@/lib/infra/log");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const info = vi.spyOn(console, "log").mockImplementation(() => {});
    log.error("invalid env", { vars: "GEMINI_API_KEY" });
    log.info("circuit closed");
    expect(JSON.parse(err.mock.calls[0][0] as string)).toEqual({
      level: "error",
      msg: "invalid env",
      vars: "GEMINI_API_KEY",
    });
    expect(JSON.parse(info.mock.calls[0][0] as string)).toEqual({ level: "info", msg: "circuit closed" });
    err.mockRestore();
    info.mockRestore();
  });
});

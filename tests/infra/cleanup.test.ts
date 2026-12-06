import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/cleanup/route";
import { fake, resetFake } from "../helpers/fake-supabase";

const { list, remove, reminders } = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn(), reminders: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/infra/env", () => ({ env: () => ({ CRON_SECRET: "test-only" }) }));
vi.mock("@/lib/appeal/reminders", () => ({ sendEscalationReminders: reminders }));
vi.mock("@/lib/supabase/admin", async () => {
  const { supabaseAdmin } = await import("../helpers/fake-supabase");
  return { supabaseAdmin: () => ({ ...supabaseAdmin(), storage: { from: () => ({ list, remove }) } }) };
});
const req = (token: string) =>
  new NextRequest("https://claimback.test/api/cron/cleanup", { headers: { authorization: "Bearer " + token } });
beforeEach(() => {
  resetFake();
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());
it("rejects unauthorized cleanup before touching storage", async () => {
  expect((await GET(req("wrong"))).status).toBe(401);
  expect(list).not.toHaveBeenCalled();
});
it("removes only stale uploads, prunes expired rows and marks stuck analyses", async () => {
  list
    .mockResolvedValueOnce({ data: [{ name: "c1" }, { name: "empty" }] })
    .mockResolvedValueOnce({
      data: [
        { name: "old", created_at: "2026-12-01T10:59:59Z" },
        { name: "boundary", created_at: "2026-12-01T11:00:00Z" },
        { name: "undated" },
      ],
    })
    .mockResolvedValueOnce({ data: null });
  fake.results["cases.delete"] = { data: [{ id: "expired" }] };
  reminders.mockRejectedValue(new Error("offline"));
  expect(await (await GET(req("test-only"))).json()).toEqual({
    files_removed: 1,
    cases_removed: 1,
    reminders: { checked: 0, sent: 0 },
  });
  expect(remove.mock.calls).toEqual([[["c1/old"]]]);
  expect(fake.calls).toEqual(
    expect.arrayContaining([
      { table: "cases", op: "eq", args: ["is_sample", false] },
      { table: "cases", op: "lt", args: ["created_at", "2026-11-01T12:00:00.000Z"] },
      { table: "cases", op: "in", args: ["status", ["new", "reading", "checking", "writing"]] },
      { table: "cases", op: "lt", args: ["updated_at", "2026-12-01T11:00:00.000Z"] },
      { table: "telemetry", op: "lt", args: ["created_at", "2026-11-01T12:00:00.000Z"] },
    ]),
  );
});
it("reports zero removals when storage and retention queries return no rows", async () => {
  list.mockResolvedValue({ data: null });
  reminders.mockResolvedValue({ checked: 1, sent: 1 });
  expect(await (await GET(req("test-only"))).json()).toEqual({
    files_removed: 0,
    cases_removed: 0,
    reminders: { checked: 1, sent: 1 },
  });
});

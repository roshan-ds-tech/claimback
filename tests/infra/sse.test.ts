import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("event stream", () => {
  it("streams each event with the request id, then closes", async () => {
    const { eventStream } = await import("@/lib/infra/sse");
    const res = eventStream("rid9", async (send) => {
      send("reading");
      send("done", { verdict: "strong" });
    });
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(res.headers.get("x-request-id")).toBe("rid9");
    expect(await res.text()).toBe(
      'event: reading\ndata: {"rid":"rid9"}\n\nevent: done\ndata: {"verdict":"strong","rid":"rid9"}\n\n',
    );
  });
});

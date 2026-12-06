import { describe, expect, it } from "vitest";
import {
  analysingPct,
  errorFor,
  fileProblem,
  MAX_UPLOAD_BYTES,
  nextAiRetry,
  readSse,
  sizeLabel,
  STAGE_OF,
} from "@/lib/view/check-flow";

describe("checker helpers", () => {
  it("accepts PDFs and photos up to 20 MB, judged by type or file name", () => {
    expect(fileProblem({ size: 1000, type: "application/pdf", name: "a.pdf" })).toBeNull();
    expect(fileProblem({ size: 1000, type: "", name: "IMG_0001.HEIC" })).toBeNull(); // some phones send no type
    expect(fileProblem({ size: 1000, type: "text/plain", name: "notes.txt" })).toBe("badType");
    expect(fileProblem({ size: MAX_UPLOAD_BYTES + 1, type: "application/pdf", name: "a.pdf" })).toBe("tooBig");
  });

  it("labels sizes in KB or MB", () => {
    expect(sizeLabel(100)).toBe("1 KB");
    expect(sizeLabel(250_000)).toBe("244 KB");
    expect(sizeLabel(3 * 1024 * 1024)).toBe("3.0 MB");
  });

  it("parses complete server-sent events and keeps a partial one for the next chunk", () => {
    const { events, rest } = readSse('event: reading\ndata: {}\n\nevent: error\ndata: {"code":"busy"}\n\nevent: wri');
    expect(events).toEqual([
      { event: "reading", data: {} },
      { event: "error", data: { code: "busy" } },
    ]);
    expect(rest).toBe("event: wri");
    expect(readSse(rest + "ting\ndata: {}\n\n").events[0].event).toBe("writing");
  });

  it("maps stages and errors", () => {
    expect([STAGE_OF.reading, STAGE_OF.checking, STAGE_OF.writing]).toEqual([0, 1, 2]);
    expect(errorFor("unreadable")).toBe("unreadable");
    expect(errorFor("busy")).toBe("aibusy");
    expect(errorFor(undefined)).toBe("generic");
    expect([0, 1, 2, 3].map(analysingPct)).toEqual([18, 51, 85, 100]);
  });

  it("retries a busy AI up to 3 times, 20 seconds apart", () => {
    let r = nextAiRetry(null);
    expect(r).toEqual({ left: 20, attempt: 1 });
    r = nextAiRetry(r);
    r = nextAiRetry(r);
    expect(r).toEqual({ left: 20, attempt: 3 });
    expect(nextAiRetry(r)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { sniff } from "@/lib/infra/filetype";

const bytes = (...xs: (number | string)[]) => {
  const out: number[] = [];
  for (const x of xs) out.push(...(typeof x === "number" ? [x] : [...x].map((c) => c.charCodeAt(0))));
  while (out.length < 16) out.push(0);
  return new Uint8Array(out);
};

describe("upload type sniffing (bytes, not names)", () => {
  it("accepts PDF, JPEG, PNG, WebP and HEIC", () => {
    expect(sniff(bytes("%PDF-1.7"))?.mime).toBe("application/pdf");
    expect(sniff(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe("image/jpeg");
    expect(sniff(bytes(0x89, "PNG", 0x0d, 0x0a))?.mime).toBe("image/png");
    expect(sniff(bytes("RIFF", 0, 0, 0, 0, "WEBP"))?.mime).toBe("image/webp");
    expect(sniff(bytes(0, 0, 0, 24, "ftypheic"))?.mime).toBe("image/heic");
  });
  it("rejects anything else, even if renamed", () => {
    expect(sniff(bytes("MZ\x90\x00"))).toBeNull(); // a Windows .exe
    expect(sniff(bytes("<html><body>"))).toBeNull();
    expect(sniff(new Uint8Array(4))).toBeNull();
  });
});

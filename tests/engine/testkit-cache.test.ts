import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("judges' test-kit reading cache", () => {
  it("matches only byte-identical official test-kit files", async () => {
    const { readFileSync } = await import("node:fs");
    const { cachedTestkitReading } = await import("@/lib/engine/testkit-cache");
    const letter = readFileSync("public/test-kit/tc2-rejection-letter.pdf");
    const bill = readFileSync("public/test-kit/tc2-hospital-bill.pdf");
    expect(
      cachedTestkitReading([
        { kind: "letter", data: letter },
        { kind: "bill", data: bill },
      ])?.id,
    ).toBe("tc2");
    // one changed byte → live reading
    const changed = Buffer.from(letter);
    changed[changed.length - 1] ^= 1;
    expect(cachedTestkitReading([{ kind: "letter", data: changed }])).toBeNull();
    // a file from another case mixed in → live reading
    const otherBill = readFileSync("public/test-kit/tc3-hospital-bill.pdf");
    expect(
      cachedTestkitReading([
        { kind: "letter", data: letter },
        { kind: "bill", data: otherBill },
      ]),
    ).toBeNull();
    // no letter → never cached
    expect(cachedTestkitReading([{ kind: "bill", data: bill }])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { addMonths, fmtDate, inr, parseRupees } from "@/lib/format";

describe("Indian rupee formatting", () => {
  it("groups in lakhs and crores", () => {
    expect(inr(185000)).toBe("₹1,85,000");
    expect(inr(4500000)).toBe("₹45,00,000");
    expect(inr(1510000)).toBe("₹15,10,000");
    expect(inr(0)).toBe("₹0");
    expect(inr(null)).toBe("—");
  });
  it("parses typed amounts", () => {
    expect(parseRupees("2,10,000")).toBe(210000);
    expect(parseRupees("₹ 45000")).toBe(45000);
    expect(parseRupees("")).toBeNull();
    expect(parseRupees("abc")).toBeNull();
  });
  it("formats dates", () => {
    expect(fmtDate("2026-12-05")).toBe("5 Dec 2026");
    expect(addMonths("2026-03-31", 1)).toBe("2026-04-30");
  });
});

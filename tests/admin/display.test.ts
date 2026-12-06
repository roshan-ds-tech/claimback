import { describe, expect, it } from "vitest";
import { ago, compactInr, deltaText, fmtVital, pct, secs, vitalState } from "@/lib/admin/display";

describe("admin dashboard formats", () => {
  it("formats money, time and shares", () => {
    expect(compactInr(25_000_000)).toBe("₹2.50 Cr");
    expect(compactInr(185_000)).toBe("₹1.9 L");
    expect(compactInr(5000)).toBe("₹5,000");
    expect(secs(0)).toBe("—");
    expect(secs(18_400)).toBe("18.4s");
    expect(pct(0.756)).toBe("76%");
  });

  it("says how long ago, in the largest sensible unit", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(ago("2026-12-06T11:59:45Z", now)).toBe("just now");
    expect(ago("2026-12-06T11:15:00Z", now)).toBe("45m ago");
    expect(ago("2026-12-06T07:00:00Z", now)).toBe("5h ago");
    expect(ago("2026-12-03T12:00:00Z", now)).toBe("3d ago");
  });

  it("rates Core Web Vitals against Google's thresholds", () => {
    expect(vitalState("LCP", 2400, 10)).toBe("good");
    expect(vitalState("LCP", 3000, 10)).toBe("ni");
    expect(vitalState("LCP", 5000, 10)).toBe("poor");
    expect(vitalState("CLS", 0.05, 0)).toBe("none");
    expect(fmtVital("CLS", 0.123)).toBe("0.12");
    expect(fmtVital("LCP", 2400)).toBe("2.4 s");
    expect(fmtVital("INP", 180.4)).toBe("180 ms");
  });

  it("describes changes, with 'lower is better' for timings", () => {
    expect(deltaText(null)).toEqual({ text: "New this period", tone: "flat" });
    expect(deltaText(0.001)).toEqual({ text: "No change", tone: "flat" });
    expect(deltaText(0.25)).toEqual({ text: "+25%", tone: "good", up: true });
    expect(deltaText(-0.1, true)).toEqual({ text: "-10 pts", tone: "bad", up: false });
    expect(deltaText(0.2, false, true)).toEqual({ text: "+20%", tone: "bad", up: true });
  });
});

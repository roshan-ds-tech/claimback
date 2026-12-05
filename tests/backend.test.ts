import { describe, expect, it } from "vitest";
import { keywordClassify, reconcile, vote } from "@/lib/classify";
import { sniff } from "@/lib/filetype";
import { icsFor } from "@/lib/ics";
import { isSameOrigin } from "@/lib/origin";
import { latinSafe, letterPdf } from "@/lib/pdf";
import { REASON_EXAMPLES } from "@/lib/reason-examples";
import { REASON_TYPES } from "@/lib/types";

const bytes = (...xs: (number | string)[]) => {
  const out: number[] = [];
  for (const x of xs) typeof x === "number" ? out.push(x) : out.push(...[...x].map((c) => c.charCodeAt(0)));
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

describe("our reason classifier", () => {
  it("has 10 labelled examples for each of the 9 types", () => {
    expect(Object.keys(REASON_EXAMPLES).sort()).toEqual([...REASON_TYPES].sort());
    for (const t of REASON_TYPES) expect(REASON_EXAMPLES[t]).toHaveLength(10);
  });
  it("k-NN: majority vote wins; confidence is the mean similarity of the winning votes", () => {
    const c = vote([
      { reason_type: "non_disclosure", similarity: 0.9 },
      { reason_type: "ped_waiting", similarity: 0.88 },
      { reason_type: "non_disclosure", similarity: 0.8 },
      { reason_type: "non_disclosure", similarity: 0.7 },
      { reason_type: "exclusion", similarity: 0.6 },
    ]);
    expect(c).toEqual({ type: "non_disclosure", confidence: 0.8, method: "knn" });
  });
  it("k-NN: ties are broken by total similarity", () => {
    expect(vote([{ reason_type: "exclusion", similarity: 0.5 }, { reason_type: "missing_documents", similarity: 0.9 }])?.type).toBe("missing_documents");
  });
  it("ignores unknown labels and returns null for nothing", () => {
    expect(vote([{ reason_type: "bogus", similarity: 1 }])).toBeNull();
  });
  it("keyword fallback is deterministic", () => {
    expect(keywordClassify("Proportionate deduction applied as room exceeded eligible category").type).toBe("room_rent_proportionate");
    expect(keywordClassify("repudiated for non-disclosure of diabetes").type).toBe("non_disclosure");
    expect(keywordClassify("Claim not payable").type).toBe("other");
  });
  it("our classifier wins when it disagrees with Gemini", () => {
    expect(reconcile({ type: "exclusion", confidence: 0.8, method: "knn" }, "non_disclosure")).toEqual({ type: "exclusion", agrees: false });
    expect(reconcile({ type: "exclusion", confidence: 0.8, method: "knn" }, "exclusion")).toEqual({ type: "exclusion", agrees: true });
  });
});

describe("CSRF origin check", () => {
  const h = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("allows same-origin and rejects other origins", () => {
    expect(isSameOrigin(h({ origin: "https://claimback.app", host: "claimback.app" }))).toBe(true);
    expect(isSameOrigin(h({ origin: "https://evil.example", host: "claimback.app" }))).toBe(false);
    expect(isSameOrigin(h({ origin: "https://claimback.app", host: "internal", "x-forwarded-host": "claimback.app" }))).toBe(true);
  });
  it("without an Origin header, needs Sec-Fetch-Site: same-origin", () => {
    expect(isSameOrigin(h({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOrigin(h({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isSameOrigin(h({}))).toBe(false);
  });
});

describe("calendar reminder (.ics)", () => {
  it("is a valid all-day event with a reminder", () => {
    const ics = icsFor({ uid: "abc", date: "2026-12-19", title: "Reply due, claim 1", description: "Go to Bima Bharosa; call 155255" });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261219");
    expect(ics).toContain("DTEND;VALUE=DATE:20261220");
    expect(ics).toContain("SUMMARY:Reply due\\, claim 1");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics.split("\r\n").length).toBeGreaterThan(10);
  });
});

describe("letter PDF", () => {
  it("makes the text safe for standard PDF fonts", () => {
    expect(latinSafe("Claim of ₹1,85,000 — “denied”…")).toBe('Claim of Rs 1,85,000 - "denied"...');
  });
  it("builds a real PDF", async () => {
    const pdf = await letterPdf("To the Grievance Officer,\n\n" + "Long line ".repeat(400));
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });
});

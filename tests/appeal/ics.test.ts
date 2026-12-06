import { describe, expect, it } from "vitest";

import { icsFor } from "@/lib/appeal/ics";

describe("calendar reminder (.ics)", () => {
  it("is a valid all-day event with a reminder", () => {
    const ics = icsFor({
      uid: "abc",
      date: "2026-12-19",
      title: "Reply due, claim 1",
      description: "Go to Bima Bharosa; call 155255",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261219");
    expect(ics).toContain("DTEND;VALUE=DATE:20261220");
    expect(ics).toContain("SUMMARY:Reply due\\, claim 1");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics.split("\r\n").length).toBeGreaterThan(10);
  });
});

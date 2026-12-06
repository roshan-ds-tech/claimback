import { describe, expect, it } from "vitest";

import { maskDeep, maskText } from "@/lib/infra/mask";

describe("Aadhaar and phone masking", () => {
  it("hides the first 8 digits of an Aadhaar number", () => {
    expect(maskText("Aadhaar: 1234 5678 4821")).toBe("Aadhaar: XXXX XXXX 4821");
    expect(maskText("UID 123456784821 on file")).toBe("UID XXXX XXXX 4821 on file");
  });
  it("hides mobile numbers", () => {
    expect(maskText("Phone: +91 98450 12345")).toBe("Phone: XXXXXXXX45");
    expect(maskText("call 9845012345 now")).toBe("call XXXXXXXX45 now");
  });
  it("keeps public helplines", () => {
    expect(maskText("Call 155255 or 1800 4254 732")).toBe("Call 155255 or 1800 4254 732");
  });
  it("hides personal emails but keeps the grievance contact", () => {
    expect(maskText("meera@gmail.com, grievance@suraksha-demo.in", ["grievance@suraksha-demo.in"])).toBe(
      "[email hidden], grievance@suraksha-demo.in",
    );
  });
  it("masks deep objects", () => {
    expect(maskDeep({ a: ["1234-5678-9012"], b: 3 })).toEqual({ a: ["XXXX XXXX 9012"], b: 3 });
  });
});

import { describe, expect, it } from "vitest";
import { EVENT_FOR } from "@/lib/appeal/complaints";
import {
  contactComplete,
  fillContact,
  hasBlanks,
  MAX_ATTACHMENT_BYTES,
  nameFromPatient,
  readyToSend,
} from "@/lib/view/complaint-form";

const ok = { name: "Meera Rao", email: "meera.rao@gmail.com", phone: "", address: "" };

describe("complaint form rules", () => {
  it("fills the name and phone blanks in all three languages", () => {
    expect(fillContact("From [your name], [your phone number]", " Meera ", "98450 00000", "m@x.in")).toBe(
      "From Meera, 98450 00000 · m@x.in",
    );
    expect(fillContact("[ನಿಮ್ಮ ಹೆಸರು] / [ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ]", "ಮೀರಾ", "", "m@x.in")).toBe("ಮೀರಾ / m@x.in");
    expect(fillContact("[आपका नाम]", "मीरा", "", "")).toBe("मीरा");
  });

  it("needs a name, a valid email, a plausible phone if given, and an address for the Ombudsman", () => {
    expect(contactComplete(ok, "company")).toBe(true);
    expect(contactComplete({ ...ok, name: "M" }, "company")).toBe(false);
    expect(contactComplete({ ...ok, email: "meera" }, "company")).toBe(false);
    expect(contactComplete({ ...ok, phone: "abc" }, "company")).toBe(false);
    expect(contactComplete({ ...ok, phone: "+91 98450-00000" }, "company")).toBe(true);
    expect(contactComplete(ok, "ombudsman")).toBe(false);
    expect(contactComplete({ ...ok, address: "12 MG Road, Bengaluru 560001" }, "ombudsman")).toBe(true);
  });

  it("sends only with consent, a real letter and attachments under the limit", () => {
    const letter = "x".repeat(80);
    expect(readyToSend(true, letter, [])).toBe(true);
    expect(readyToSend(false, letter, [])).toBe(false);
    expect(readyToSend(true, "too short", [])).toBe(false);
    expect(readyToSend(true, letter, [{ size: MAX_ATTACHMENT_BYTES + 1 }])).toBe(false);
  });

  it("spots blanks left in the letter", () => {
    expect(hasBlanks("Call me on [your phone number]")).toBe(true);
    expect(hasBlanks("Clause [4]")).toBe(false);
  });

  it("records the right tracker event and cleans the patient's name", () => {
    expect(Object.values(EVENT_FOR)).toEqual(["sent_to_company", "sent_to_irdai", "sent_to_ombudsman"]);
    expect(nameFromPatient("Meera Rao (demo)")).toBe("Meera Rao");
    expect(nameFromPatient("Ravi XXXX1234")).toBe("Ravi");
    expect(nameFromPatient(null)).toBe("");
  });
});

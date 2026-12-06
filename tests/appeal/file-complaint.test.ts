import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetFake } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
vi.mock("@/lib/supabase/server", () => ({ hasSupabase: () => false, supabaseServer: async () => ({}) }));

beforeEach(resetFake);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("complaint filing steps", () => {
  const pdf = (name: string, size = 100) =>
    new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, ...new Array(size).fill(32)])], name, {
      type: "application/pdf",
    });
  const payload = {
    level: "company" as const,
    name: "Meera Rao",
    email: "meera.rao@gmail.com",
    phone: "",
    body: "x".repeat(90),
    attachLetterPdf: true,
    consent: true as const,
  };

  it("accepts up to 3 real PDFs or photos and rejects the rest", async () => {
    const { readAttachments } = await import("@/lib/appeal/file-complaint");
    const ok = await readAttachments([pdf("bill.pdf"), "a string field"]);
    expect(Array.isArray(ok) && ok.map((a) => [a.filename, a.contentType])).toEqual([["bill.pdf", "application/pdf"]]);
    expect(await readAttachments([pdf("1.pdf"), pdf("2.pdf"), pdf("3.pdf"), pdf("4.pdf")])).toEqual({
      error: "too_many_files",
      status: 400,
    });
    expect(await readAttachments([new File(["hello"], "notes.pdf", { type: "application/pdf" })])).toEqual({
      error: "bad_file_type",
      status: 400,
    });
    expect(await readAttachments([pdf("big.pdf", 4 * 1024 * 1024)])).toEqual({ error: "files_too_big", status: 413 });
  });

  it("attaches the letter as a PDF only when our font can draw it", async () => {
    const { letterAttachment } = await import("@/lib/appeal/file-complaint");
    const en = await letterAttachment("Dear Sir, please review claim CL/1 for ₹1,85,000.", "CB-1");
    expect(en?.filename).toBe("complaint-CB-1.pdf");
    expect(en?.content.subarray(0, 5).toString()).toBe("%PDF-");
    expect(await letterAttachment("ಮಾನ್ಯರೇ, ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ", "CB-1")).toBeNull();
  });

  it("never emails for a demo insurer typed with a placeholder address", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "claims@example.com");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { sendComplaint, willEmail } = await import("@/lib/appeal/file-complaint");
    const demo = { level: "company" as const, to: "grievance@suraksha-demo.in", label: "Suraksha", demo: true };
    expect(willEmail(demo, "judge@example.com")).toBe(false);
    const out = await sendComplaint({
      to: demo,
      p: { ...payload, email: "judge@example.com" },
      subject: "s",
      ref: "CB-1",
      attachments: [],
      idempotencyKey: "k",
    });
    expect(out).toEqual({ status: "demo", providerId: null, failure: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("emails the real recipient with the family in copy, and reports a provider failure", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "claims@example.com");
    const bodies: { to: string[]; cc?: string[]; reply_to: string }[] = [];
    vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ id: "em_9" }), { status: 200 });
    });
    const { sendComplaint } = await import("@/lib/appeal/file-complaint");
    const real = { level: "company" as const, to: "gro@insurer.co.in", label: "Insurer", demo: false };
    const out = await sendComplaint({
      to: real,
      p: payload,
      subject: "Appeal",
      ref: "CB-1",
      attachments: [],
      idempotencyKey: "k2",
    });
    expect(out).toEqual({ status: "sent", providerId: "em_9", failure: null });
    expect(bodies[0]).toMatchObject({
      to: ["gro@insurer.co.in"],
      cc: ["meera.rao@gmail.com"],
      reply_to: "meera.rao@gmail.com",
    });

    vi.stubGlobal(
      "fetch",
      async () => new Response(JSON.stringify({ message: "domain not verified" }), { status: 403 }),
    );
    const failed = await sendComplaint({
      to: real,
      p: payload,
      subject: "Appeal",
      ref: "CB-1",
      attachments: [],
      idempotencyKey: "k3",
    });
    expect(failed).toEqual({ status: "failed", providerId: null, failure: "domain not verified" });
  });
});

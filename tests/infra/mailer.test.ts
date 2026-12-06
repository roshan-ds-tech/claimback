import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("email transport", () => {
  it("is off without settings, Resend with a key and sender", async () => {
    const { mailEnabled, mailTransport } = await import("@/lib/infra/mailer");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("RESEND_API_KEY", "");
    expect(mailEnabled()).toBe(false);
    expect(mailTransport()).toBe("off");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "ClaimBack <claims@example.com>");
    expect(mailTransport()).toBe("resend");
  });

  it("sends through Resend with a safe display name and the idempotency key", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "ClaimBack <claims@example.com>");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendMail } = await import("@/lib/infra/mailer");
    const out = await sendMail({
      fromName: 'Meera "Rao"\r\nBcc: x@evil.test',
      to: ["grievance@insurer.test"],
      replyTo: "meera@example.com",
      subject: "s",
      text: "t",
      html: "h",
      idempotencyKey: "complaint:1",
    });
    expect(out.id).toBe("em_1");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["idempotency-key"]).toBe("complaint:1");
    const body = JSON.parse(String(init.body));
    // Header injection characters are stripped from the display name.
    expect(body.from).toBe("Meera Rao Bcc: x@evil.test via ClaimBack <claims@example.com>");
    expect(body.from).not.toMatch(/[\r\n"]/);
  });

  it("reports a provider error with its status", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "claims@example.com");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ message: "invalid to" }), { status: 422 }));
    const { sendMail } = await import("@/lib/infra/mailer");
    await expect(
      sendMail({
        fromName: "A",
        to: ["bad"],
        replyTo: "a@b.c",
        subject: "s",
        text: "t",
        html: "h",
        idempotencyKey: "k",
      }),
    ).rejects.toMatchObject({ message: "invalid to", status: 422 });
  });

  it("escapes HTML in the letter body", async () => {
    const { complaintHtml } = await import("@/lib/infra/mailer");
    const html = complaintHtml({ intro: "i", body: "<script>alert(1)</script> & co", footer: "f" });
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; co");
    expect(html).not.toContain("<script>");
  });
});

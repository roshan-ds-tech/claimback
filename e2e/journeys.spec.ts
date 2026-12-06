import { expect, test } from "@playwright/test";

/** Critical user journeys, in a real browser. None of these call Gemini or email anyone. */

test.describe("home", () => {
  test("explains the product and leads to the checker", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ClaimBack/);
    await expect(page.locator("#hero-h")).toContainText("Insurance claim rejected?");
    await page
      .locator(".hero2")
      .getByRole("link", { name: /Check my insurance claim/ })
      .click();
    await expect(page).toHaveURL(/\/check$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("rejection letter");
  });

  test("switches language to Kannada and Hindi and back", async ({ page, isMobile }) => {
    test.skip(isMobile, "the language switch is inside the mobile menu");
    await page.goto("/");
    await page.locator(".nav2-right .nav-seg button[lang=kn]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("#hero-h")).toContainText("ವಿಮಾ");
    await page.locator(".nav2-right .nav-seg button[lang=hi]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator("#hero-h")).toContainText("बीमा");
    await page.locator(".nav2-right .nav-seg button[lang=en]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("mobile menu opens and navigates", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: /open menu/i }).click();
    await page.locator("#mobile-sheet").getByRole("link", { name: "Test kit" }).click();
    await expect(page).toHaveURL(/\/test-kit$/);
  });
});

test.describe("sample result", () => {
  test("shows the verdict, the proof and a ready letter", async ({ page }) => {
    await page.goto("/case/sample-strong");
    await expect(page.getByText("Strong case to appeal").first()).toBeVisible();
    await page
      .getByRole("button", { name: /See the proof/ })
      .first()
      .click();
    await expect(page.locator(".rv-quote, mark, .hl").first()).toBeVisible();
    const letter = page.locator("#letter");
    await expect(letter).toHaveValue(/Grievance Officer/);
  });

  test("downloads the letter as a PDF", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit download events are flaky in headless mode");
    await page.goto("/case/sample-strong");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download PDF/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  });

  test("files a complaint from the portal (sample: demo, nothing sent)", async ({ page }) => {
    await page.goto("/case/sample-strong");
    await page.getByRole("button", { name: /File complaint from ClaimBack/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Insurance company").first()).toBeVisible();
    await dialog.getByRole("button", { name: /Continue/ }).click();
    await dialog.locator("#fc-name").fill("Test Judge");
    await dialog.locator("#fc-email").fill("judge@example.com");
    await dialog.getByRole("button", { name: /Continue/ }).click();
    await expect(dialog.locator("#fc-body")).toHaveValue(/Test Judge|Meera/);
    await dialog.locator(".fc-consent input").check();
    await dialog.getByRole("button", { name: /Send complaint/ }).click();
    await expect(dialog.getByText(/Demo: not sent/)).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(/Deadline tracker/)).toBeVisible();
  });

  test("the at-a-glance bar shows the next step and jumps to sections", async ({ page }) => {
    await page.goto("/case/sample-strong");
    const bar = page.getByRole("navigation", { name: "On this page" });
    await expect(bar).toContainText("Your next step");
    await bar.getByRole("link", { name: /Ask/ }).click();
    await expect(page).toHaveURL(/#sec-ask$/);
    await expect(page.getByRole("heading", { name: "Ask about your policy" })).toBeInViewport();
  });

  test("the Ask panel is there with suggested questions", async ({ page }) => {
    await page.goto("/case/sample-worth");
    await expect(page.getByRole("heading", { name: "Ask about your policy" })).toBeVisible();
    await expect(page.locator(".ask-chip")).toHaveCount(3);
  });
});

test.describe("checker", () => {
  test("asks for the rejection letter before submitting", async ({ page }) => {
    await page.goto("/check");
    const submit = page.getByRole("button", { name: /Check my case/ });
    test.skip(await submit.isDisabled(), "uploads are switched off on this copy (no server secrets, e.g. CI)");
    await submit.click();
    await expect(page.getByText("Please add the rejection letter.")).toBeVisible();
  });

  test("a judge can load a test case in one click", async ({ page }) => {
    await page.goto("/test-kit");
    await page
      .getByRole("link", { name: /Run this case/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/check\?kit=tc1/);
    await expect(page.locator(".kit-note")).toContainText("Test case loaded");
    await expect(page.locator(".slot.done")).toHaveCount(4);
  });

  test("when the AI is busy it counts down and retries by itself, keeping the files and amounts", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "network is mocked; runs once, in Chromium");
    const created: { claimed_amount: number | null }[] = [];
    let analyses = 0;
    await page.route("**/auth/v1/**", (r) => r.fulfill({ status: 500, json: {} })); // no real sign-in needed
    await page.route("**/api/cases", (r) => {
      created.push(r.request().postDataJSON());
      return r.fulfill({
        json: {
          id: "00000000-0000-4000-8000-000000000001",
          uploads: [{ kind: "letter", signedUrl: "/__test-upload" }],
        },
      });
    });
    await page.route("**/__test-upload", (r) => r.fulfill({ status: 200, body: "" }));
    await page.route("**/api/cases/*/analyze", (r) =>
      ++analyses === 1
        ? r.fulfill({ status: 503, json: { error: "busy" } })
        : r.fulfill({
            status: 200,
            contentType: "text/event-stream",
            body: "event: reading\ndata: {}\n\nevent: done\ndata: {}\n\n",
          }),
    );
    await page.clock.install();
    await page.goto("/check?kit=tc2");
    const submit = page.getByRole("button", { name: /Check my case/ });
    test.skip(await submit.isDisabled(), "uploads are switched off on this copy (no server secrets, e.g. CI)");
    await expect(page.locator(".slot.done")).toHaveCount(4);
    await page.locator("#claimed").fill("1,85,000");
    await submit.click();

    await expect(page.getByRole("heading", { name: "Our AI reader is busy for a moment." })).toBeVisible();
    await expect(page.getByText(/try again by ourselves in 20 seconds/)).toBeVisible();
    // One second at a time, so React renders each tick of the countdown.
    for (let i = 0; i < 22 && analyses < 2; i++) await page.clock.runFor(1000);
    await expect.poll(() => analyses).toBe(2);
    expect(created).toHaveLength(2);
    expect(created.map((c) => c.claimed_amount)).toEqual([185000, 185000]); // amounts survive the retry
  });
});

test.describe("other pages", () => {
  test("test kit filters by verdict", async ({ page }) => {
    await page.goto("/test-kit");
    await expect(page.locator(".kb-folder")).toHaveCount(6);
    await page.getByRole("tab", { name: /Worth appealing/ }).click();
    await expect(page.locator(".kb-folder")).toHaveCount(2);
    await page.getByRole("tab", { name: /Looks valid/ }).click();
    await expect(page.locator(".kb-folder")).toHaveCount(1);
  });

  test("my cases shows an empty state for a new visitor", async ({ page }) => {
    await page.goto("/cases");
    await expect(page.getByText("No cases yet.")).toBeVisible();
  });

  test("about, rights and the admin sign-in load", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Health insurance claim rejected?");
    await page.goto("/rights");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("unknown pages get a helpful 404", async ({ page }) => {
    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("link", { name: /Check my claim/ }).first()).toBeVisible();
  });
});

test.describe("full analysis (live, uses Gemini)", () => {
  test.skip(!process.env.E2E_LIVE, "set E2E_LIVE=1 to run a real analysis");
  test("runs test case 2 to a Strong verdict", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/check?kit=tc2");
    await expect(page.locator(".slot.done")).toHaveCount(4);
    await page.getByRole("button", { name: /Check my case/ }).click();
    await page.waitForURL(/\/case\/[0-9a-f-]{36}/, { timeout: 150_000 });
    await expect(page.getByText("Strong case to appeal").first()).toBeVisible();
  });
});

test.describe("theme", () => {
  test.use({ colorScheme: "dark" });
  test("opens in light mode even when the device prefers dark, and the toggle still works", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await page.getByRole("button", { name: "Switch to dark theme" }).locator("visible=true").first().click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("the tab icon files are served", async ({ request }) => {
    for (const p of ["/favicon.ico", "/icon.svg", "/favicon-32.png", "/apple-touch-icon.png"])
      expect((await request.get(p)).status(), p).toBe(200);
  });
});

test("a language saved in this browser wins over a missing cookie, and the cookie follows", async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "runs once, in Chromium");
  await page.addInitScript(() => localStorage.setItem("cb_lang", "kn"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
  await expect.poll(async () => (await context.cookies(baseURL)).find((c) => c.name === "cb_lang")?.value).toBe("kn");
});

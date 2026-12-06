import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** WCAG 2.1 A/AA checks with axe-core on every main page. Serious and critical issues fail the test. */
// Check the finished page, not a frame mid-animation (entrance animations fade content in).
test.use({ reducedMotion: "reduce" });

const PAGES = [
  "/",
  "/check",
  "/case/sample-strong",
  "/test-kit",
  "/about",
  "/rights",
  "/cases",
  "/policy-check",
  "/admin/login",
];

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  return blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(" ")}`);
}
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800); // let entrance animations settle
}

for (const path of PAGES) {
  test(`accessibility: ${path}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe runs once, in Chromium");
    await open(page, path);
    expect(await axe(page)).toEqual([]);
  });
}

// Dark theme: contrast is checked again with the dark colours.
for (const path of ["/", "/case/sample-strong", "/check", "/test-kit", "/about"]) {
  test(`accessibility, dark theme: ${path}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe runs once, in Chromium");
    await page.addInitScript(() => localStorage.setItem("cb-theme-v2", "dark"));
    await open(page, path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await axe(page)).toEqual([]);
  });
}

// Kannada and Hindi: the page language is declared, and the translated pages pass too.
for (const lang of ["kn", "hi"]) {
  for (const path of ["/", "/case/sample-strong", "/check"]) {
    test(`accessibility, ${lang}: ${path}`, async ({ page, context, browserName, baseURL }) => {
      test.skip(browserName !== "chromium", "axe runs once, in Chromium");
      await context.addCookies([{ name: "cb_lang", value: lang, url: baseURL! }]);
      await open(page, path);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      expect(await axe(page)).toEqual([]);
    });
  }
}

test("accessibility: the complaint dialog, open", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "axe runs once, in Chromium");
  await open(page, "/case/sample-strong");
  await page.getByRole("button", { name: /File complaint from ClaimBack/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(400);
  expect(await axe(page)).toEqual([]);
});

test("keyboard: skip link first, then the dialog traps focus and Escape closes it", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "runs once, in Chromium");
  await open(page, "/case/sample-strong");
  await page.keyboard.press("Tab");
  const skip = page.locator("a.skip");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);

  const opener = page.getByRole("button", { name: /File complaint from ClaimBack/ });
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

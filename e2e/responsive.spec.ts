import { expect, test } from "@playwright/test";

/** Every page fits the screen (no sideways scrolling) on every device profile, in all three languages. */
const PAGES = ["/", "/check", "/case/sample-strong", "/test-kit", "/about", "/rights", "/cases"];

for (const lang of ["en", "kn", "hi"]) {
  test(`no horizontal overflow (${lang})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "cb_lang", value: lang, url: baseURL! }]);
    for (const path of PAGES) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(1);
    }
  });
}

test("visual snapshots @visual", async ({ page }) => {
  for (const path of ["/", "/case/sample-strong", "/test-kit", "/about"]) {
    await page.goto(path);
    await page.waitForTimeout(1500);
    await expect(page).toHaveScreenshot(`${path === "/" ? "home" : path.slice(1).replace(/\W+/g, "-")}.png`, {
      fullPage: false,
      maxDiffPixelRatio: 0.02,
      animations: "disabled",
    });
  }
});

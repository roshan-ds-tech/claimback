import { expect, test } from "@playwright/test";
import { dict } from "../lib/i18n/dict";

for (const lang of ["kn", "hi"] as const) {
  test(`every page and its fonts follow ${lang}`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "cb_lang", value: lang, url: baseURL! }]);
    const d = dict(lang);
    const pages = [
      "/",
      "/check",
      "/test-kit",
      "/about",
      "/rights",
      "/cases",
      "/policy-check",
      "/case/sample-strong",
      "/admin/login",
      "/missing-localized-page",
    ];
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      const heading = page.locator("h1").first();
      await expect(heading).toHaveText(lang === "kn" ? /[\u0c80-\u0cff]/ : /[\u0900-\u097f]/);
      const fonts = await heading.evaluate((el) => ({
        heading: getComputedStyle(el).fontFamily,
        body: getComputedStyle(document.body).fontFamily,
      }));
      expect(fonts.heading).toMatch(lang === "kn" ? /Anek[ _]Kannada/ : /Anek[ _]Devanagari/);
      expect(fonts.body).toMatch(lang === "kn" ? /Hind[ _]Mysuru/ : /Hind/);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        path,
      ).toBeLessThanOrEqual(1);
    }
    await page.goto("/test-kit");
    await page.getByRole("tab", { name: d.common.verdictShort.valid }).click();
    await expect(page.locator(".kb-folder")).toHaveCount(1);
    await expect(page.locator(".kb-t")).toHaveText(d.kitCases[5].title);
    await page.getByText(d.pageCopy.whyThisVerdict, { exact: true }).click();
    await expect(page.locator(".kb-why p")).toHaveText(d.kitCases[5].why);
    await expect(page.locator(".kb-actions a")).toHaveAttribute("href", "/check?kit=tc6");
  });
}
test("language switching refreshes About and Test Kit content", async ({ page, isMobile }) => {
  await page.goto("/about");
  if (isMobile) await page.getByRole("button", { name: dict("en").nav.openMenu, exact: true }).click();
  await page.getByRole("button", { name: "ಕನ್ನಡ", exact: true }).locator("visible=true").first().click();
  await expect(page.locator("h1")).toHaveText(dict("kn").pageCopy.healthInsuranceClaimRejectedWeHelpFamilies);
  await page.goto("/test-kit");
  if (isMobile) await page.getByRole("button", { name: dict("kn").nav.openMenu, exact: true }).click();
  await page.getByRole("button", { name: "हिंदी", exact: true }).locator("visible=true").first().click();
  await expect(page.locator("h1")).toHaveText(new RegExp(dict("hi").pageCopy.sixClaimFiles));
});

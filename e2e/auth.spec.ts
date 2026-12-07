import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.use({ reducedMotion: "reduce" });
const token = "a".repeat(64);
for (const [lang, heading, button] of [
  ["en", "Your cases. Your next step.", "Confirm and open my cases"],
  ["hi", "आपके केस। आपका अगला कदम।", "पुष्टि करें और मेरे केस खोलें"],
  ["kn", "ನಿಮ್ಮ ಪ್ರಕರಣಗಳು. ನಿಮ್ಮ ಮುಂದಿನ ಹೆಜ್ಜೆ.", "ದೃಢಪಡಿಸಿ ನನ್ನ ಪ್ರಕರಣಗಳನ್ನು ತೆರೆಯಿರಿ"],
] as const) {
  test(`email confirmation is private, accessible and translated (${lang})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "cb_lang", value: lang, url: baseURL! }]);
    const authRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/auth/v1/")) authRequests.push(request.url());
    });
    const response = await page.goto(`/auth/confirm?next=/cases&token_hash=${token}&type=email`);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: button, exact: true })).toBeVisible();
    await expect(page.locator("main > div").first()).toHaveCSS("opacity", "1");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(authRequests).toHaveLength(0);
    const results = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
test("invalid links offer recovery and cannot submit a verification", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=invalid&type=recovery&next=//evil.test");
  await expect(page.getByRole("heading", { name: "This sign-in link is not valid." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send a new link" })).toHaveAttribute("href", "/cases");
  await expect(page.locator('form[action="/auth/callback"]')).toHaveCount(0);
});

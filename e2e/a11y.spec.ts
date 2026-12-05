import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** WCAG 2.1 A/AA checks with axe-core on every main page. Serious and critical issues fail the test. */
// Check the finished page, not a frame mid-animation (entrance animations fade content in).
test.use({ reducedMotion: "reduce" });

const PAGES = ["/", "/check", "/case/sample-strong", "/test-kit", "/about", "/rights", "/cases", "/policy-check", "/admin/login"];

for (const path of PAGES) {
  test(`accessibility: ${path}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe runs once, in Chromium");
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800); // let entrance animations settle
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}

import { describe, expect, it } from "vitest";
import { dict } from "@/lib/i18n/dict";
import { TESTKIT } from "@/lib/fixtures/testkit";
import { fmt } from "@/lib/i18n/dict";

/** Every leaf, including entries inside the translated content arrays. */
function leaves(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}.${key}`));
}
describe.each(["kn", "hi"] as const)("%s page translations", (lang) => {
  const d = dict(lang);
  it("translates all page headings and six complete claim scenarios", () => {
    const script = lang === "kn" ? /[\u0c80-\u0cff]/ : /[\u0900-\u097f]/;
    expect(d.pageCopy.sixClaimFiles).toMatch(script);
    expect(d.pageCopy.healthInsuranceClaimRejectedWeHelpFamilies).toMatch(script);
    expect(d.pageCopy.signIn).toMatch(script);
    expect(d.pageCopy.thisPageDoesnTExistButYour).toMatch(script);
    expect(d.kitCases.map((c) => c.id)).toEqual(TESTKIT.map((c) => c.id));
    for (const c of d.kitCases) for (const text of [c.title, c.scenario, c.why]) expect(text).toMatch(script);
    for (const step of d.aboutContent.STEPS) expect(step.d).toMatch(script);
  });
  it("preserves every interpolation token and original prompt excerpt", () => {
    const translated = new Map(leaves(d));
    for (const [path, text] of leaves(dict("en"))) {
      const value = translated.get(path);
      expect(value, path).toBeDefined();
      expect(value?.match(/\{[^}]+\}/g)?.sort() ?? [], path).toEqual(text.match(/\{[^}]+\}/g)?.sort() ?? []);
    }
    expect(d.aboutContent.PROMPTS.map((p) => p.excerpt)).toEqual(dict("en").aboutContent.PROMPTS.map((p) => p.excerpt));
    expect(fmt(d.pageCopy.kitDownload, { name: "policy.pdf" })).toContain("policy.pdf");
  });
});

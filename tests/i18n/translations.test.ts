import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("translations", () => {
  const keys = (o: unknown, p = ""): string[] =>
    o && typeof o === "object" && !Array.isArray(o)
      ? Object.entries(o).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k))
      : [p];
  const load = (l: string) => JSON.parse(readFileSync(`lib/i18n/${l}.json`, "utf8"));
  const en = keys(load("en")).sort();

  it.each(["kn", "hi"])("%s has every English string, and no extra ones", (l) => {
    const other = keys(load(l)).sort();
    expect(en.filter((k) => !other.includes(k))).toEqual([]);
    expect(other.filter((k) => !en.includes(k))).toEqual([]);
  });

  it.each(["kn", "hi"])("%s keeps the same {placeholders} as English", (l) => {
    const E = load("en");
    const O = load(l);
    const get = (o: Record<string, unknown>, k: string) =>
      k.split(".").reduce<unknown>((x, p) => (x as Record<string, unknown>)?.[p], o);
    const ph = (v: unknown) => (typeof v === "string" ? (v.match(/\{[a-z]+\}/gi) ?? []).sort().join() : "");
    const off = en.filter((k) => ph(get(E, k)) !== ph(get(O, k)));
    expect(off).toEqual([]);
  });
});

describe("rights page links", () => {
  it.each(["en", "kn", "hi"])("every %s rule points at an official link we know", async (l) => {
    const { isLinkKey } = await import("@/lib/content/links");
    const rules = JSON.parse(readFileSync(`lib/i18n/${l}.json`, "utf8")).rights.rules as { link: string }[];
    expect(rules.map((r) => r.link).filter((k) => !isLinkKey(k))).toEqual([]);
  });
});

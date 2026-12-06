import { readFileSync } from "node:fs";
import { TESTKIT } from "@/lib/fixtures/testkit";
import { embed } from "@/lib/engine/embed";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSample } from "@/lib/fixtures/samples";

/**
 * Integration test of lib/engine/pipeline.ts with an in-memory Supabase and a mocked Gemini.
 * Proves: stage order, files deleted after reading, masking before save, verdict from our engine,
 * template fallback when Gemini's writing step fails, and refusal of non-document uploads.
 */
vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const db: { cases: Row[]; findings: Row[]; letters: Row[]; policy_chunks: Row[] } = {
  cases: [],
  findings: [],
  letters: [],
  policy_chunks: [],
};
let storage: Record<string, Uint8Array> = {};

function table(name: keyof typeof db) {
  let filters: [string, unknown][] = [];
  let pending: { op: "update" | "delete"; patch?: Row } | null = null;
  const match = (r: Row) => filters.every(([k, v]) => r[k] === v);
  const api = {
    select: () => api,
    eq: (k: string, v: unknown) => {
      filters.push([k, v]);
      if (pending?.op === "update") db[name].filter(match).forEach((r) => Object.assign(r, pending!.patch));
      if (pending?.op === "delete") db[name] = db[name].filter((r) => !match(r));
      return api;
    },
    single: async () => ({ data: db[name].find(match) ?? null, error: null }),
    update: (patch: Row) => ((pending = { op: "update", patch }), (filters = []), api),
    delete: () => ((pending = { op: "delete" }), (filters = []), api),
    insert: async (rows: Row | Row[]) => {
      db[name].push(...(Array.isArray(rows) ? rows : [rows]));
      return { error: null };
    },
  };
  return api;
}

vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: () => ({
    from: (n: keyof typeof db) => table(n),
    rpc: async (fn: string) =>
      fn === "match_reasons"
        ? { data: Array(5).fill({ reason_type: "non_disclosure", similarity: 0.83 }), error: null }
        : { data: [], error: null },
    storage: {
      from: () => ({
        list: async (prefix: string) => ({
          data: Object.keys(storage)
            .filter((k) => k.startsWith(prefix + "/"))
            .map((k) => ({ name: k.split("/")[1] })),
        }),
        download: async (path: string) => ({ data: storage[path] ? new Blob([storage[path] as BlobPart]) : null }),
        remove: async (paths: string[]) => (paths.forEach((p) => delete storage[p]), { error: null }),
      }),
    },
  }),
}));

vi.mock("@/lib/engine/embed", () => ({
  embed: vi.fn(async (t: string[]) => t.map(() => Array(384).fill(0.01))),
  toVector: () => "[0]",
}));

const explain = vi.fn();
vi.mock("@/lib/gemini", async () => {
  const s = getSample("strong")!;
  return {
    geminiReady: () => true,
    withTimeout: <T>(run: (signal: AbortSignal) => Promise<T>) => run(new AbortController().signal),
    extractDocuments: async () => ({
      extracted: { ...s.x, patient_name: "Meera Rao, Aadhaar 1234 5678 4821, phone 9845012345" },
      pages: [{ doc: "policy", page: 1, text: "Policy start date: 12 March 2020. Renewed without break." }],
      readable: true,
    }),
    explainAndWrite: (...a: unknown[]) => explain(...a),
  };
});

const { analyzeCase, UnreadableError } = await import("@/lib/engine/pipeline");
const PDF = new TextEncoder().encode("%PDF-1.7 fake letter body");

beforeEach(() => {
  db.cases = [{ id: "c1", language: "en", claimed_amount: null, approved_amount: null }];
  db.findings = [];
  db.letters = [];
  db.policy_chunks = [];
  storage = { "c1/letter__letter.pdf": PDF, "c1/policy__policy.pdf": PDF };
  explain.mockReset();
  vi.mocked(embed).mockReset();
});

describe("analysis pipeline", () => {
  it("reads, decides with our engine, writes, and deletes the files", async () => {
    explain.mockResolvedValue({
      sentence: "S",
      meaning: "M",
      reasons: [],
      terms: [],
      letter: "Dear Sir or Madam, ... a Gemini-written letter body.",
    });
    const stages: string[] = [];
    const { verdict } = await analyzeCase("c1", (s) => void stages.push(s));
    expect(stages).toEqual(["reading", "checking", "writing", "done"]);
    expect(verdict).toBe("strong");
    expect(Object.keys(storage)).toHaveLength(0); // files deleted right after reading
    const c = db.cases[0];
    expect(c.status).toBe("done");
    expect(c.verdict).toBe("strong");
    expect(String(c.patient)).toContain("XXXX XXXX 4821"); // Aadhaar masked before saving
    expect(String(c.patient)).not.toContain("9845012345"); // phone masked
    expect(db.findings.map((f) => f.key)).toEqual(["five_year", "unrelated_illness", "no_fraud"]);
    expect(db.letters[0].body).toContain("Gemini-written");
    // Gemini only gets our findings and verdict; it never decides.
    expect((explain.mock.calls[0][0] as { verdict: string }).verdict).toBe("strong");
  });

  it("falls back to the template letter when Gemini's writing step fails", async () => {
    explain.mockRejectedValue(new Error("429 quota"));
    const { verdict } = await analyzeCase("c1", () => {});
    expect(verdict).toBe("strong");
    expect(db.cases[0].status).toBe("done");
    expect(String(db.letters[0].body)).toContain("To the Grievance Officer,");
    expect(String(db.letters[0].body)).toContain("6 years");
  });

  it("refuses files that are not real documents, and still deletes them", async () => {
    storage = { "c1/letter__letter.pdf": new TextEncoder().encode("MZ this is an exe renamed to pdf") };
    await expect(analyzeCase("c1", () => {})).rejects.toBeInstanceOf(UnreadableError);
    expect(Object.keys(storage)).toHaveLength(0);
  });
});

it.each(TESTKIT)("finishes $id from its four official PDFs when model services are unavailable", async (fixture) => {
  storage = Object.fromEntries(
    fixture.docs.map(({ kind, file }) => [`c1/${kind}__${file}`, readFileSync(`public/test-kit/${file}`)]),
  );
  vi.mocked(embed).mockRejectedValue(new Error("embedding unavailable"));
  explain.mockRejectedValue(new Error("writer unavailable"));
  await analyzeCase("c1", () => {});
  expect(db.cases[0]).toMatchObject({
    status: "done",
    verdict: fixture.expect.verdict,
    reason_type: fixture.expect.reason,
  });
  expect(db.findings.map((f) => f.rule)).toEqual(expect.arrayContaining(fixture.expect.rules));
  expect(db.letters[0].body).toContain("To the Grievance Officer");
  expect(Object.keys(storage)).toEqual([]);
});

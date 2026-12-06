import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { embed, toVector } from "@/lib/engine/embed";
vi.mock("@/lib/infra/env", () => ({
  env: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://example.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test" }),
}));
const { local } = vi.hoisted(() => ({ local: vi.fn() }));
vi.mock("@huggingface/transformers", () => ({ env: {}, pipeline: async () => local }));
beforeEach(async () => {
  const { breaker } = await import("@/lib/infra/breaker");
  breaker("embed-edge").reset();
  local.mockReset();
});
afterEach(() => vi.unstubAllGlobals());
it("reuses cached vectors and only requests missing normalized texts", async () => {
  const vector = Array<number>(384).fill(0.5);
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ embeddings: [vector] })));
  vi.stubGlobal("fetch", fetcher);
  expect(await embed([" a  phrase "])).toEqual([vector]);
  expect(await embed(["a phrase", " next "])).toEqual([vector, vector]);
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ texts: ["next"] });
  expect(toVector([1 / 3, -1])).toBe("[0.333333,-1.000000]");
});
it.each([
  ["invalid vector", 200],
  ["unavailable", 503],
])("uses the local model when the edge returns %s", async (text, status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ embeddings: [[1]] }, { status })));
  const vector = Array<number>(384).fill(0.25);
  local.mockResolvedValue({ tolist: () => [vector] });
  expect(await embed([text])).toEqual([vector]);
  expect(local).toHaveBeenCalledWith([text], { pooling: "mean", normalize: true });
});

it("embeds duplicate clauses once and restores the original order", async () => {
  const a = Array<number>(384).fill(0.1),
    b = Array<number>(384).fill(0.2);
  const fetcher = vi.fn().mockResolvedValue(Response.json({ embeddings: [a, b] }));
  vi.stubGlobal("fetch", fetcher);
  expect(await embed(["same clause", "another clause", " same  clause "])).toEqual([a, b, a]);
  expect(JSON.parse(fetcher.mock.calls[0][1].body).texts).toEqual(["same clause", "another clause"]);
});
it("rejects a partial batch from both services and retries without cached fragments", async () => {
  const vector = Array<number>(384).fill(0.5);
  const texts = ["first paragraph", "second paragraph"];
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ embeddings: [vector] }))
    .mockResolvedValueOnce(Response.json({ embeddings: [vector, vector] }));
  vi.stubGlobal("fetch", fetcher);
  local.mockResolvedValue({ tolist: () => [vector, [0.1]] });
  await expect(embed(texts)).rejects.toThrow("bad embedding");
  expect(await embed(texts)).toEqual([vector, vector]);
  expect(JSON.parse(fetcher.mock.calls[1][1].body).texts).toEqual(texts);
});

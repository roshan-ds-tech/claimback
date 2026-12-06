/**
 * A chainable fake of the Supabase admin client for server tests. Every query method returns the builder; awaiting
 * it resolves to fake.results[`${table}.${firstMethod}`]. RPC calls return fake.rpcResult. Every call is recorded.
 * Use with: vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
 */
type Call = { table: string; op: string; args: unknown[] };
type Result = { data?: unknown; error?: unknown; count?: number };

type FakeState = { calls: Call[]; results: Record<string, Result>; rpcResult: { data: unknown; error: unknown } };

/** Kept on globalThis so tests that call vi.resetModules() still share one fake with the code they re-import. */
const store = globalThis as typeof globalThis & { __fakeSupabase?: FakeState };
export const fake: FakeState = (store.__fakeSupabase ??= {
  calls: [],
  results: {},
  rpcResult: { data: true, error: null },
});

/** Call in beforeEach: no recorded calls, empty results, RPCs succeed. */
export function resetFake() {
  fake.calls.length = 0;
  fake.results = {};
  fake.rpcResult = { data: true, error: null };
}

function builder(table: string) {
  let first = "";
  const proxy: object = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "then") {
          const r = fake.results[`${table}.${first}`] ?? { data: null, error: null };
          return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(r).then(res, rej);
        }
        return (...args: unknown[]) => {
          if (!first) first = String(prop);
          fake.calls.push({ table, op: String(prop), args });
          return proxy;
        };
      },
    },
  );
  return proxy;
}

const client = {
  from: (t: string) => builder(t),
  rpc: async (name: string, args: unknown) => {
    fake.calls.push({ table: "rpc", op: name, args: [args] });
    return fake.rpcResult;
  },
  storage: {
    getBucket: async () => fake.results["storage.getBucket"] ?? { data: { public: false }, error: null },
  },
};

/** Stands in for lib/supabase/admin's export. */
export const supabaseAdmin = () => client;

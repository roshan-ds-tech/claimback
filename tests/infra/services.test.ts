import { describe, expect, it, vi } from "vitest";

import { resolveService } from "@/lib/infra/services";

describe("service discovery", () => {
  it("prefers SERVICE_<NAME>_URL, else derives from the Supabase project", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    expect(resolveService("embed")).toMatchObject({
      url: "https://abc.supabase.co/functions/v1/embed",
      source: "derived",
    });
    vi.stubEnv("SERVICE_EMBED_URL", "https://embed.example.com/v1/");
    expect(resolveService("embed")).toMatchObject({ url: "https://embed.example.com/v1", source: "env" });
    vi.unstubAllEnvs();
  });
});

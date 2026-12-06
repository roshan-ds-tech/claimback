import { expect, it, vi } from "vitest";
import { EXTRACT_SCHEMA } from "@/lib/gemini/extract";
import expected from "./extract-schema.json";
vi.mock("server-only", () => ({}));
it("preserves the extraction response schema", () => {
  expect(EXTRACT_SCHEMA).toStrictEqual(expected);
});

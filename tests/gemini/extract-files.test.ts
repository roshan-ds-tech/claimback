import { beforeEach, expect, it, vi } from "vitest";
import { log } from "@/lib/infra/log";
import { extractDocuments } from "@/lib/gemini/extract";

const { upload, remove, generate } = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn(), generate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/infra/filetype", () => ({ INLINE_LIMIT_BYTES: 0 }));
vi.mock("@/lib/gemini/client", () => ({ client: () => ({ files: { upload, delete: remove } }), generate }));
const file = { kind: "letter" as const, name: "letter.pdf", mimeType: "application/pdf", data: Buffer.from("%PDF") };
beforeEach(() => vi.resetAllMocks());
it("deletes earlier remote documents when a later upload fails", async () => {
  upload
    .mockResolvedValueOnce({ name: "files/first", uri: "example:first" })
    .mockRejectedValueOnce(new Error("upload failed"));

  await expect(extractDocuments([file, { ...file, kind: "policy", name: "policy.pdf" }])).rejects.toThrow(
    "upload failed",
  );
  expect(remove.mock.calls).toEqual([[{ name: "files/first" }]]);
  expect(generate).not.toHaveBeenCalled();
});

it("attempts every removal and reports only the failed count when the reader also fails", async () => {
  const warn = vi.spyOn(log, "warn").mockImplementation(() => {});
  try {
    upload
      .mockResolvedValueOnce({ name: "files/a", uri: "example:a" })
      .mockResolvedValueOnce({ name: "files/b", uri: "example:b" });
    generate.mockRejectedValue(new Error("read failed"));
    remove.mockRejectedValueOnce(new Error("private provider details")).mockResolvedValueOnce({});
    await expect(extractDocuments([file, { ...file, kind: "policy" }])).rejects.toThrow("read failed");
    expect(remove.mock.calls).toEqual([[{ name: "files/a" }], [{ name: "files/b" }]]);
    expect(warn.mock.calls).toEqual([["Gemini file cleanup incomplete", { failed: 1 }]]);
  } finally {
    warn.mockRestore();
  }
});

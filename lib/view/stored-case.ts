import { z } from "zod";
import { DOC_KINDS } from "@/lib/types";

export const DocumentPagesZ = z.object({
  kind: z.enum(DOC_KINDS),
  pages: z.array(z.object({ page: z.number(), text: z.string() })),
});
export const StoredDocumentZ = DocumentPagesZ.extend({ name: z.string() });
export const StoredFindingZ = z.object({
  rule: z.enum(["R0", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8"]),
  strength: z.enum(["strong", "check", "valid"]),
  key: z.string(),
  title: z.string(),
  explanation: z.string(),
  quote: z.string().nullable(),
  source_doc: z.enum(DOC_KINDS).nullable(),
  page: z.number().nullable(),
});
export const PositionedFindingZ = StoredFindingZ.extend({
  position: z.number(),
  params: z.record(z.string(), z.union([z.string(), z.number()])).nullish(),
});

/** Decode stored rows individually so a damaged row cannot hide other evidence. */
export function readRows<S extends z.ZodType>(schema: S, rows: unknown): z.output<S>[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const result = schema.safeParse(row);
    return result.success ? [result.data] : [];
  });
}

import { DOC_KINDS, type Lang } from "@/lib/types";

/** Building blocks for the JSON schemas sent to Gemini (responseJsonSchema). Nullable = "not in the documents". */
export const STRING = { type: "string" };
export const NULLABLE_STRING = { type: ["string", "null"] };
export const NULLABLE_INT = { type: ["integer", "null"] };
export const NULLABLE_BOOL = { type: ["boolean", "null"] };
export const nullableEnum = (values: readonly string[]) => ({ type: ["string", "null"], enum: [...values, null] });
export const quoteSchema = {
  type: ["object", "null"],
  properties: { doc: { type: "string", enum: [...DOC_KINDS] }, page: NULLABLE_INT, text: STRING },
  required: ["doc", "page", "text"],
};

/** The language each prompt asks Gemini to write in. */
export const LANG_NAME: Record<Lang, string> = { en: "English", kn: "Kannada (ಕನ್ನಡ)", hi: "Hindi (हिंदी)" };

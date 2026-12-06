/** Shared request schemas (zod), built from the same tuples as the types, so the two can't drift apart. */
import { z } from "zod";
import { validEmail } from "./appeal/complaints";
import { DOC_KINDS, EVENT_TYPES, LANGS, LEVELS } from "./types";
import { PHONE_RE } from "./view/complaint-form";

export const LangZ = z.enum(LANGS);
export const LevelZ = z.enum(LEVELS);
export const DocKindZ = z.enum(DOC_KINDS);
export const EventTypeZ = z.enum(EVENT_TYPES);

/** A calendar date (YYYY-MM-DD) that exists and isn't later than tomorrow (time zones). */
export const PastDateZ = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => !Number.isNaN(Date.parse(d)) && Date.parse(d) <= Date.now() + 86_400_000, "date");

export const EmailZ = z.string().trim().max(200).refine(validEmail, "email");
export const NameZ = z.string().trim().min(2).max(100);
export const PhoneZ = z.string().trim().regex(PHONE_RE);
export const PostalAddressZ = z.string().trim().min(10).max(400);
export const OfficeIdZ = z.string().max(40);

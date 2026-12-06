import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "@/lib/types";
import { LANG_COOKIE, dict, isLang } from "./dict";

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
}

export async function getDict() {
  const lang = await getLang();
  return { lang, d: dict(lang) };
}

"use client";
import { useI18n } from "@/lib/i18n/client";

export type NavLink = { key: string; label: string; href: string };

/** The main sections, in the order they appear. */
export function useNavLinks(): NavLink[] {
  const { d } = useI18n();
  return [
    { key: "about", label: d.nav.about, href: "/about" },
    { key: "rights", label: d.nav.rights, href: "/rights" },
    { key: "cases", label: d.nav.cases, href: "/cases" },
    { key: "kit", label: d.nav.testKit, href: "/test-kit" },
  ];
}

/** The section the current page belongs to, if any. */
export const currentKey = (links: NavLink[], path: string) => links.find((l) => path.startsWith(l.href))?.key ?? null;

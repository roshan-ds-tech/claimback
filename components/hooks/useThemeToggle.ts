"use client";
import { useTheme } from "next-themes";
import { useIsClient } from "./useBrowser";

/** Light/dark switch. The theme is only known in the browser, so the server render (and hydration) show "light". */
export function useThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = useIsClient() && resolvedTheme === "dark";
  return { dark, toggle: () => setTheme(dark ? "light" : "dark") };
}

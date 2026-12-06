"use client";
import { usePathname } from "next/navigation";

/** Public-site chrome (footer) is not shown inside the admin area. */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  return usePathname().startsWith("/admin") ? null : children;
}

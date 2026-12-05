"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While a case is still being analysed, refresh the page every 2 s until it is done. */
export function Poller({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(async () => {
      const res = await fetch(`/api/cases/${id}`, { cache: "no-store" }).catch(() => null);
      const j = res && res.ok ? await res.json() : null;
      if (!j || ["done", "error"].includes(j.status)) router.refresh();
    }, 2000);
    return () => clearInterval(t);
  }, [id, router]);
  return null;
}

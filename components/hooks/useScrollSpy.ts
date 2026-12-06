"use client";
import { useEffect, useState } from "react";

/** The id of the section currently being read (the topmost one in the reading band below the sticky bars). */
export function useScrollSpy(ids: readonly string[], rootMargin = "-140px 0px -55% 0px"): string {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin },
    );
    key.split(",").forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [key, rootMargin]);
  return active;
}

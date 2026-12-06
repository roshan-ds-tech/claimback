"use client";
import { useEffect, useState } from "react";
import { DOC_KINDS } from "@/lib/view/check-flow";
import type { DocKind, Verdict } from "@/lib/types";
import type { Slot } from "./useUploadSlots";

type ManifestCase = {
  id: string;
  title: string;
  expect: { verdict: Verdict };
  files: { kind: DocKind; file: string }[];
};
export type KitInfo = { id: string; title: string; verdict: Verdict };

const isManifest = (v: unknown): v is ManifestCase[] =>
  Array.isArray(v) &&
  v.every((c) => typeof c?.id === "string" && Array.isArray(c?.files) && typeof c?.expect?.verdict === "string");

/** Judges' test kit: /check?kit=tc2 loads that case's PDFs into the slots, so there's nothing to download or pick. */
export function useTestKit(setSlot: (i: number, s: Partial<Slot>) => void): KitInfo | null {
  const [kit, setKit] = useState<KitInfo | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("kit");
    if (!id || !/^tc\d{1,2}$/.test(id)) return;
    let cancelled = false;
    (async () => {
      try {
        const manifest: unknown = await fetch("/test-kit/manifest.json").then((r) => r.json());
        if (!isManifest(manifest)) return;
        const k = manifest.find((x) => x.id === id);
        if (!k || cancelled) return;
        setKit({ id: k.id, title: k.title, verdict: k.expect.verdict });
        await Promise.all(
          k.files.map(async (f) => {
            const blob = await fetch(f.file).then((r) => r.blob());
            const i = DOC_KINDS.indexOf(f.kind);
            if (i >= 0 && !cancelled)
              setSlot(i, {
                file: new File([blob], f.file.split("/").pop() ?? `${f.kind}.pdf`, { type: "application/pdf" }),
                st: "done",
                pct: 100,
                msg: undefined,
              });
          }),
        );
      } catch {
        // the judge can still pick the files by hand
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setSlot]); // setSlot is stable, so this runs once: the kit comes from the URL the page was opened with
  return kit;
}

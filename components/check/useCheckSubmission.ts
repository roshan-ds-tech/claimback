"use client";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { ensureAnonSession } from "@/lib/supabase/browser";
import type { DocKind, Lang } from "@/lib/types";
import { DOC_KINDS, errorFor, nextAiRetry, readSse, STAGE_OF, type CheckError } from "@/lib/view/check-flow";
import { putFile } from "./upload";
import type { Slot } from "./useUploadSlots";

export type Amounts = { claimed: number | null; paid: number | null };
type View = "form" | "analysing" | "error";
type CreatedCase = { id: string; uploads: { kind: DocKind; signedUrl: string }[] };

/** The "done" screen stays this long before the result opens. */
const REDIRECT_DELAY_MS = 900;
const DONE_STAGE = 3;

const isCreatedCase = (v: unknown): v is CreatedCase =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as CreatedCase).id === "string" &&
  Array.isArray((v as CreatedCase).uploads);

/**
 * Sending a check: create the case, upload each file to its signed URL, then stream the analysis stages.
 * If the AI is briefly over quota, it counts down and retries by itself with the same files and amounts.
 */
export function useCheckSubmission(o: { slots: Slot[]; setSlot: (i: number, s: Partial<Slot>) => void; lang: Lang }) {
  const router = useRouter();
  const [view, setView] = useState<View>("form");
  const [errKind, setErrKind] = useState<CheckError>("unreadable");
  const [aiRetry, setAiRetry] = useState<{ left: number; attempt: number } | null>(null);
  const [amounts, setAmounts] = useState<Amounts>({ claimed: null, paid: null });
  const [stage, setStage] = useState(0);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const openCase = (id: string) => router.push(`/case/${id}`);

  const fail = (kind: CheckError) => {
    if (kind === "aibusy") setAiRetry(nextAiRetry);
    setErrKind(kind);
    setView("error");
    setBusy(false);
  };

  /** Reads the server-sent stage events from POST /api/cases/:id/analyze. */
  const analyse = async (id: string) => {
    const res = await fetch(`/api/cases/${id}/analyze`, { method: "POST" });
    if (res.status === 429) return fail("busy");
    if (res.status === 503) return fail("aibusy");
    if (res.status === 409) return openCase(id); // already analysed or running: show the case
    if (!res.ok || !res.body) return fail("generic");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const { events, rest } = readSse(buf + dec.decode(value, { stream: true }));
      buf = rest;
      for (const { event, data } of events) {
        if (event && event in STAGE_OF) setStage(STAGE_OF[event]);
        if (event === "done") {
          setAiRetry(null);
          setStage(DONE_STAGE);
          setBusy(false);
          setTimeout(() => openCase(id), REDIRECT_DELAY_MS);
          return;
        }
        if (event === "error") return fail(errorFor(data.code));
      }
    }
    // Stream ended without a final event (e.g. the connection dropped): the case page polls the status column.
    openCase(id);
  };

  const start = async (amt: Amounts) => {
    setAmounts(amt);
    setView("form");
    setBusy(true);
    try {
      await ensureAnonSession();
      const fileFor = new Map<DocKind, File>();
      DOC_KINDS.forEach((kind, i) => {
        const f = o.slots[i].file;
        if (f) fileFor.set(kind, f);
      });
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language: o.lang,
          claimed_amount: amt.claimed,
          approved_amount: amt.paid,
          files: [...fileFor].map(([kind, f]) => ({
            kind,
            name: f.name,
            type: f.type || "application/octet-stream",
            size: f.size,
          })),
        }),
      });
      if (!res.ok) return fail(res.status === 429 ? "busy" : "generic");
      const created: unknown = await res.json();
      if (!isCreatedCase(created)) return fail("generic");
      setCaseId(created.id);
      await Promise.all(
        created.uploads.map(async (u) => {
          const i = DOC_KINDS.indexOf(u.kind);
          const file = fileFor.get(u.kind);
          if (!file) return;
          o.setSlot(i, { st: "up", pct: 0 });
          await putFile(u.signedUrl, file, (pct) => o.setSlot(i, { pct }));
          o.setSlot(i, { st: "done", pct: 100 });
        }),
      );
      setView("analysing");
      setStage(0);
      await analyse(created.id);
    } catch {
      fail("generic");
    }
  };

  // AI busy: count down, then retry with the same files and amounts.
  const retryNow = useEffectEvent(() => void start(amounts));
  useEffect(() => {
    if (view !== "error" || errKind !== "aibusy" || !aiRetry) return;
    const t = setTimeout(
      () => (aiRetry.left <= 1 ? retryNow() : setAiRetry({ ...aiRetry, left: aiRetry.left - 1 })),
      1000,
    );
    return () => clearTimeout(t);
  }, [view, errKind, aiRetry]);

  return {
    view,
    errKind,
    retryIn: aiRetry?.left ?? null,
    autoRetrying: errKind === "aibusy" && aiRetry !== null,
    stage,
    caseId,
    busy,
    start,
    retry: () => void start(amounts),
    backToForm: () => {
      setView("form");
      setCaseId(null);
    },
  };
}

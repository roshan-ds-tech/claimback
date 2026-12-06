"use client";
import { useState } from "react";
import type { Lang } from "@/lib/types";

export type Answer = {
  found: boolean;
  answer: string;
  citations: { id: string; label: string; quote: string }[];
  verified: boolean;
};
export type Turn = { id: number; q: string; a?: Answer; error?: string };

/** Questions shorter than this are ignored (a stray tap or a cut-off phrase). */
export const MIN_QUESTION_CHARS = 3;

const isAnswer = (v: unknown): v is Answer =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as Answer).answer === "string" &&
  Array.isArray((v as Answer).citations);
const isBusy = (status: number, body: unknown) =>
  status === 429 || (body as { error?: unknown } | null)?.error === "busy";

/** The conversation with POST /api/cases/:id/ask: each question becomes a turn that later gets its answer or an error. */
export function useAsk(caseId: string, lang: Lang, messages: { busy: string; error: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const settle = (id: number, patch: Partial<Turn>) =>
    setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const ask = async (question: string) => {
    const q = question.trim();
    if (q.length < MIN_QUESTION_CHARS || busy) return false;
    const id = Date.now();
    setBusy(true);
    setTurns((ts) => [...ts, { id, q }]);
    try {
      const res = await fetch(`/api/cases/${caseId}/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, lang }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (res.ok && isAnswer(body)) settle(id, { a: body });
      else settle(id, { error: isBusy(res.status, body) ? messages.busy : messages.error });
    } catch {
      settle(id, { error: messages.error });
    } finally {
      setBusy(false);
    }
    return true;
  };

  return { turns, busy, ask };
}

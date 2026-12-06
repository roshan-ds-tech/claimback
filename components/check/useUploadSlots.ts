"use client";
import { useCallback, useState } from "react";
import { DOC_KINDS, fileProblem } from "@/lib/view/check-flow";

export type Slot = { file: File | null; st: "empty" | "up" | "done" | "err"; pct: number; msg?: string };
const empty = (): Slot[] => DOC_KINDS.map(() => ({ file: null, st: "empty", pct: 0 }));

/** The four document slots (letter, policy, discharge, bill): picking, checking, progress and clearing. */
export function useUploadSlots(messages: { tooBig: string; badType: string }) {
  const [slots, setSlots] = useState<Slot[]>(empty);
  const setSlot = useCallback(
    (i: number, s: Partial<Slot>) => setSlots((prev) => prev.map((x, j) => (j === i ? { ...x, ...s } : x))),
    [],
  );

  /** Returns true when the file was accepted. */
  const pick = (i: number, f: File | undefined): boolean => {
    if (!f) return false;
    const problem = fileProblem(f);
    if (problem) {
      setSlot(i, { file: null, st: "err", msg: messages[problem] });
      return false;
    }
    setSlot(i, { file: f, st: "done", pct: 100, msg: undefined });
    return true;
  };

  return { slots, setSlot, pick, reset: () => setSlots(empty()) };
}

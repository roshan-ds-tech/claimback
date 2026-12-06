"use client";
import { useState } from "react";
import { useToast } from "@/components/layout/Providers";
import { useStoredString } from "@/components/hooks/useBrowser";
import { parseStoredEvents } from "@/lib/view/case-ui";
import { useI18n } from "@/lib/i18n/client";
import type { CaseEvent, CaseView } from "@/lib/types";

/**
 * The case's tracker events ("sent to the insurer", "they replied"…). Real cases save them on the server;
 * sample cases keep them in this browser only.
 */
export function useCaseEvents(view: CaseView) {
  const toast = useToast();
  const { d } = useI18n();
  const [stored, store] = useStoredString(`cb_sample_events_${view.slug ?? view.id}`);
  const [local, setLocal] = useState<CaseEvent[] | null>(null);
  const events = local ?? (view.is_sample ? parseStoredEvents(stored) : null) ?? view.events;

  const addEvent = async (type: CaseEvent["type"]) => {
    const today = new Date().toISOString().slice(0, 10);
    if (view.is_sample) {
      const next = [...events, { type, happened_on: today }];
      setLocal(next);
      store(JSON.stringify(next));
      toast(d.result.toast.sent);
      return;
    }
    const res = await fetch(`/api/cases/${view.id}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type, happened_on: today }),
    });
    if (!res.ok) return toast(d.result.toast.fail);
    setLocal((await res.json()).events);
    toast(d.result.toast.sent);
  };

  return { events, setEvents: setLocal, addEvent };
}

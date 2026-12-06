"use client";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";

/** Events are sent in batches, at most this often. */
const BATCH_MS = 4000;

type Ev = {
  kind: "vital" | "error";
  name: string;
  value?: number;
  rating?: string;
  page: string;
  message?: string;
  device: "mobile" | "desktop";
};

const queue: Ev[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let errorsSent = 0;
const device = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches ? "mobile" : "desktop";

/** Batches events and sends them with sendBeacon, so reporting never slows the page or blocks navigation. */
function flush() {
  timer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, 20) });
  if (!navigator.sendBeacon?.("/api/telemetry", new Blob([body], { type: "application/json" })))
    fetch("/api/telemetry", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
      keepalive: true,
    }).catch(() => {});
}
function push(e: Ev) {
  queue.push(e);
  if (!timer) timer = setTimeout(flush, BATCH_MS);
}

/** Real-user monitoring: Core Web Vitals and uncaught errors, anonymous and rate-capped (5 errors per page view). */
export function Telemetry() {
  useReportWebVitals((m) => {
    if (!["LCP", "INP", "CLS", "FCP", "TTFB"].includes(m.name)) return;
    push({
      kind: "vital",
      name: m.name,
      value: Math.round(m.value * (m.name === "CLS" ? 1000 : 1)) / (m.name === "CLS" ? 1000 : 1),
      rating: m.rating,
      page: location.pathname,
      device: device(),
    });
  });
  useEffect(() => {
    const report = (message: string) => {
      if (errorsSent++ >= 5) return;
      push({
        kind: "error",
        name: "client",
        page: location.pathname,
        message: message.slice(0, 400),
        device: device(),
      });
    };
    const onError = (e: ErrorEvent) => report(`${e.message} @ ${(e.filename ?? "").split("/").pop()}:${e.lineno}`);
    const onRejection = (e: PromiseRejectionEvent) =>
      report(`unhandled: ${String((e.reason as Error)?.message ?? e.reason)}`);
    const onHide = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);
  return null;
}

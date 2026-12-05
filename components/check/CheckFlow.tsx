"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ic, P } from "@/components/ui/icons";
import { parseRupees } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import { ensureAnonSession } from "@/lib/supabase/browser";
import type { DocKind } from "@/lib/types";

type Slot = { file: File | null; st: "empty" | "up" | "done" | "err"; pct: number; msg?: string };
const KINDS: DocKind[] = ["letter", "policy", "discharge", "bill"];
const MAX = 20 * 1024 * 1024;
const OK_TYPE = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
const sizeLabel = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** XHR so the slot can show real upload progress. Same request shape as supabase-js uploadToSignedUrl. */
function putFile(url: string, file: File, onPct: (n: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(String(xhr.status))));
    xhr.onerror = () => reject(new Error("network"));
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", file);
    xhr.send(form);
  });
}

export function CheckFlow({ enabled }: { enabled: boolean }) {
  const { d, lang } = useI18n();
  const c = d.check;
  const router = useRouter();
  const [slots, setSlots] = useState<Slot[]>(KINDS.map(() => ({ file: null, st: "empty", pct: 0 })));
  const [missing, setMissing] = useState(false);
  const [view, setView] = useState<"form" | "analysing" | "error">("form");
  const [errKind, setErrKind] = useState<"unreadable" | "busy" | "aibusy" | "generic">("unreadable");
  // Gemini momentarily over quota: retry by itself (re-submitting the files still held in the browser).
  const [aiRetry, setAiRetry] = useState<{ left: number; attempt: number } | null>(null);
  const [resubmit, setResubmit] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [an, setAn] = useState(0);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const cams = useRef<(HTMLInputElement | null)[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);

  const setSlot = (i: number, s: Partial<Slot>) => setSlots((prev) => prev.map((x, j) => (j === i ? { ...x, ...s } : x)));

  const pick = (i: number, f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX) return setSlot(i, { file: null, st: "err", msg: c.tooBig });
    if (!OK_TYPE.test(f.type) && !/\.(pdf|jpe?g|png|webp|heic)$/i.test(f.name)) return setSlot(i, { file: null, st: "err", msg: c.badType });
    setSlot(i, { file: f, st: "done", pct: 100, msg: undefined });
    if (i === 0) setMissing(false);
  };

  // Judges' test kit: /check?kit=tc2 loads that case's PDFs into the slots, so there is nothing to download or pick.
  const [kit, setKit] = useState<{ id: string; title: string; verdict: string } | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("kit");
    if (!id || !/^tc\d{1,2}$/.test(id)) return;
    let cancelled = false;
    (async () => {
      try {
        const manifest = (await fetch("/test-kit/manifest.json").then((r) => r.json())) as { id: string; title: string; expect: { verdict: string }; files: { kind: DocKind; file: string }[] }[];
        const k = manifest.find((x) => x.id === id);
        if (!k || cancelled) return;
        setKit({ id: k.id, title: k.title, verdict: k.expect.verdict });
        await Promise.all(
          k.files.map(async (f) => {
            const blob = await fetch(f.file).then((r) => r.blob());
            const i = KINDS.indexOf(f.kind);
            if (i >= 0 && !cancelled) setSlot(i, { file: new File([blob], f.file.split("/").pop() ?? `${f.kind}.pdf`, { type: "application/pdf" }), st: "done", pct: 100, msg: undefined });
          }),
        );
      } catch {
        // the judge can still pick the files by hand
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (missing) summaryRef.current?.focus();
  }, [missing]);
  useEffect(() => {
    if (view !== "form") headRef.current?.focus();
  }, [view]);

  const fail = (kind: typeof errKind) => {
    if (kind === "aibusy") setAiRetry((r) => ((r?.attempt ?? 0) < 3 ? { left: 20, attempt: (r?.attempt ?? 0) + 1 } : null));
    setErrKind(kind);
    setView("error");
    setBusy(false);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!slots[0].file) {
      setSlot(0, { st: "err", msg: c.slotError });
      setMissing(true);
      return;
    }
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await ensureAnonSession();
      const files = KINDS.map((kind, i) => ({ kind, f: slots[i].file })).filter((x): x is { kind: DocKind; f: File } => Boolean(x.f));
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language: lang,
          claimed_amount: parseRupees(String(form.get("claimed") ?? "")),
          approved_amount: parseRupees(String(form.get("paid") ?? "")),
          files: files.map(({ kind, f }) => ({ kind, name: f.name, type: f.type || "application/octet-stream", size: f.size })),
        }),
      });
      if (!res.ok) return fail(res.status === 429 ? "busy" : "generic");
      const { id, uploads } = (await res.json()) as { id: string; uploads: { kind: DocKind; signedUrl: string }[] };
      setCaseId(id);
      await Promise.all(
        uploads.map(async (u) => {
          const i = KINDS.indexOf(u.kind);
          setSlot(i, { st: "up", pct: 0 });
          await putFile(u.signedUrl, files.find((x) => x.kind === u.kind)!.f, (pct) => setSlot(i, { pct }));
          setSlot(i, { st: "done", pct: 100 });
        }),
      );
      setView("analysing");
      setAn(0);
      await analyse(id);
    } catch {
      fail("generic");
    }
  };

  /** Reads the server-sent stage events from POST /api/cases/:id/analyze. */
  const analyse = async (id: string) => {
    const res = await fetch(`/api/cases/${id}/analyze`, { method: "POST" });
    if (res.status === 429) return fail("busy");
    if (res.status === 503) return fail("aibusy");
    if (res.status === 409) return router.push(`/case/${id}`); // already analysed or running: show the case
    if (!res.ok || !res.body) return fail("generic");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() ?? "";
      for (const part of parts) {
        const ev = /^event: (\w+)/m.exec(part)?.[1];
        const data = JSON.parse(/^data: (.*)$/m.exec(part)?.[1] ?? "{}");
        if (ev === "reading") setAn(0);
        if (ev === "checking") setAn(1);
        if (ev === "writing") setAn(2);
        if (ev === "done") {
          setAiRetry(null);
          setAn(3);
          setBusy(false);
          setTimeout(() => router.push(`/case/${id}`), 900);
          return;
        }
        if (ev === "error") return fail(data.code === "unreadable" ? "unreadable" : data.code === "busy" ? "aibusy" : "generic");
      }
    }
    // Stream ended without a final event (e.g. the connection dropped): the case page polls the status column.
    router.push(`/case/${id}`);
  };

  // Countdown, then go back to the form and submit it again with the same files.
  useEffect(() => {
    if (view !== "error" || errKind !== "aibusy" || !aiRetry) return;
    if (aiRetry.left <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- countdown finished: back to the form for the automatic retry
      setView("form");
      setResubmit(true);
      return;
    }
    const t = setTimeout(() => setAiRetry((r) => (r ? { ...r, left: r.left - 1 } : r)), 1000);
    return () => clearTimeout(t);
  }, [view, errKind, aiRetry]);
  useEffect(() => {
    if (!resubmit || view !== "form") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot flag for the automatic resubmit
    setResubmit(false);
    formRef.current?.requestSubmit();
  }, [resubmit, view]);

  const retry = () => {
    setSlots(KINDS.map(() => ({ file: null, st: "empty", pct: 0 })));
    setView("form");
    setCaseId(null);
  };

  if (view === "analysing") {
    const stages = c.an.stages;
    const pct = Math.min(100, Math.round((an / 3) * 100 + (an < 3 ? 18 : 0)));
    return (
      <div className="wrap-narrow" style={{ paddingTop: 96, paddingBottom: 140, maxWidth: 720 }}>
        <div className="card stack-32" style={{ padding: "clamp(24px, 5vw, 48px)", boxShadow: "var(--shadow-2)" }} aria-busy={an < 3}>
          <div className="stack-12">
            <p className="eyebrow">{c.an.eyebrow}</p>
            <h1 ref={headRef} tabIndex={-1} className="h3" style={{ fontSize: "clamp(26px, 3vw, 34px)", outline: "none" }} aria-live="polite">
              {c.an.heads[Math.min(an, 3)]}
            </h1>
            <p className="muted" style={{ fontSize: 17 }}>{c.an.time}</p>
          </div>
          <div className="progress" style={{ height: 10 }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={c.an.progress}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <ol>
            {stages.map((g, i) => {
              const done = i < an, active = i === an;
              return (
                <li key={g.label} className={`stage-row ${done ? "done" : active ? "active" : "pending"}`}>
                  <span className={`n ${active ? "pulse" : ""}`}>{done ? <Ic d={P.check} className="ic ic-sm" /> : i + 1}</span>
                  <div className="stack-8" style={{ gap: 2 }}>
                    <p style={{ fontWeight: 700 }}>{g.label}</p>
                    <p className="small muted">{g.sub}</p>
                  </div>
                  <span className="label muted" style={{ fontWeight: 500 }}>{done ? c.an.done : active ? c.an.working : c.an.next}</span>
                </li>
              );
            })}
          </ol>
          {an >= 3 && caseId && (
            <Link className="btn btn-primary btn-lg btn-block fade-up" href={`/case/${caseId}`}>
              {c.an.see}
              <Ic d={P.arrow} />
            </Link>
          )}
          <p className="well small" style={{ padding: "14px 18px" }}>
            <b>{c.an.good}</b> {c.an.goodV}
          </p>
        </div>
      </div>
    );
  }

  if (view === "error") {
    return (
      <div className="wrap-narrow" style={{ paddingTop: 96, paddingBottom: 140, maxWidth: 720 }}>
        <div className="card stack-24" style={{ padding: "clamp(24px, 5vw, 48px)" }} role="alert">
          <span className="ic-box">
            <svg className="ic ic-lg" viewBox="0 0 24 24" aria-hidden="true"><path d={P.file} /><path d="M12 11v3M12 17h.01" /></svg>
          </span>
          <h1 ref={headRef} tabIndex={-1} className="h3" style={{ fontSize: "clamp(26px, 3vw, 34px)", outline: "none" }}>
            {errKind === "unreadable" ? c.err.h1 : errKind === "busy" ? c.err.busy : errKind === "aibusy" ? c.err.aiBusy : c.err.generic}
          </h1>
          {errKind === "aibusy" && (
            <p className="muted" style={{ fontSize: 18 }} aria-live="polite">
              {aiRetry ? c.err.aiBusyRetry.replace("{n}", String(Math.max(0, aiRetry.left))) : c.err.aiBusyGaveUp}
            </p>
          )}
          {errKind === "unreadable" && (
            <>
              <p className="muted" style={{ fontSize: 18 }}>{c.err.body}</p>
              <ul className="stack-12">
                {c.err.tips.map((t) => (
                  <li key={t} className="row small" style={{ gap: 10, flexWrap: "nowrap" }}>
                    <span className="dot" />
                    {t}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="row" style={{ gap: 12 }}>
            <button type="button" className="btn btn-primary" onClick={errKind === "aibusy" && aiRetry ? () => setAiRetry((r) => (r ? { ...r, left: 0 } : r)) : retry}>
              <Ic d={P.retry} />
              {c.err.retry}
            </button>
            <Link className="btn btn-secondary" href="/case/sample-strong">{d.common.sample}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap-narrow" style={{ paddingTop: 64, paddingBottom: 120 }}>
      <form ref={formRef} className="stack-48" onSubmit={submit} noValidate>
        <div className="stack-16">
          <p className="eyebrow">{c.eyebrow}</p>
          <h1 className="h2" style={{ fontSize: "clamp(36px, 4vw, 52px)" }}>{c.h1}</h1>
          <p className="lead">{c.lead}</p>
        </div>

        {kit && (
          <div className="kit-note" role="status">
            <span className="chip chip-yellow">{c.kit.tag}</span>
            <p>
              <b>{kit.title}.</b> {c.kit.body.replace("{verdict}", c.kit.verdicts[kit.verdict as "strong" | "worth" | "valid"] ?? kit.verdict)}
            </p>
          </div>
        )}

        {!enabled && (
          <div className="card" role="status" style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <p className="small">{c.noBackend}</p>
            <Link className="btn btn-secondary btn-sm" href="/case/sample-strong">{d.common.sample}</Link>
          </div>
        )}

        {missing && (
          <div ref={summaryRef} tabIndex={-1} className="card fade-up" role="alert" style={{ padding: "18px 20px", display: "flex", gap: 14, alignItems: "flex-start", border: "2px solid var(--text)", boxShadow: "0 0 0 4px var(--accent-soft)" }}>
            <Ic d={P.alert} />
            <div className="stack-8">
              <p style={{ fontWeight: 700 }}>{c.missingTitle}</p>
              <p className="small muted">{c.missingBody}</p>
            </div>
          </div>
        )}

        <fieldset className="stack-16" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="h4" style={{ marginBottom: 16 }}>{c.docs}</legend>
          {KINDS.map((kind, i) => {
            const s = slots[i];
            const m = c.slots[i];
            const errId = `slot-err-${kind}`;
            return (
              <div key={kind} className={`slot ${s.st === "done" ? "done" : ""} ${s.st === "err" ? "err" : ""}`}>
                <span className={s.st === "done" ? "ic-box yellow" : "ic-box"}>
                  {s.st === "done" ? <Ic d={P.check} className="ic ic-lg" /> : <Ic d={P.file + "M10 9H8M16 13H8M16 17H8"} className="ic ic-lg" />}
                </span>
                <div className="stack-8" style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 10 }}>
                    <p style={{ fontWeight: 700, fontSize: 19 }}>{m.title}</p>
                    <span className={i === 0 ? "chip chip-yellow" : "chip"}>{m.tag}</span>
                  </div>
                  {s.st === "empty" && <p className="small muted">{m.help}</p>}
                  {s.st === "up" && s.file && (
                    <div className="stack-8">
                      <div className="row-between small">
                        <span style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{s.file.name}</span>
                        <span className="muted">{s.pct}%</span>
                      </div>
                      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.pct} aria-label={c.uploading}>
                        <span style={{ width: `${s.pct}%` }} />
                      </div>
                    </div>
                  )}
                  {s.st === "done" && s.file && <p className="small muted" style={{ overflowWrap: "anywhere" }}>{s.file.name} · {sizeLabel(s.file.size)} · {c.ready}</p>}
                  {s.st === "err" && (
                    <p className="error-text" id={errId}>
                      <Ic d={P.alert} className="ic ic-sm" />
                      {s.msg ?? c.slotError}
                    </p>
                  )}
                </div>
                <div className="row" style={{ gap: 8, flex: "none" }}>
                  <input
                    ref={(el) => { inputs.current[i] = el; }}
                    id={`file-${kind}`}
                    type="file"
                    className="sr"
                    accept="application/pdf,image/*"
                    aria-label={fmt(c.chooseFor, { title: m.title })}
                    aria-describedby={s.st === "err" ? errId : undefined}
                    aria-invalid={s.st === "err" || undefined}
                    tabIndex={-1}
                    onChange={(e) => { pick(i, e.target.files?.[0]); e.target.value = ""; }}
                  />
                  <input ref={(el) => { cams.current[i] = el; }} type="file" className="sr" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true" onChange={(e) => { pick(i, e.target.files?.[0]); e.target.value = ""; }} />
                  {(s.st === "empty" || s.st === "err") && (
                    <>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={!enabled} onClick={() => inputs.current[i]?.click()} aria-label={fmt(c.chooseFor, { title: m.title })}>
                        <Ic d={P.upload} className="ic ic-sm" />
                        {c.choose}
                      </button>
                      <button type="button" className="icon-btn show-sm" disabled={!enabled} onClick={() => cams.current[i]?.click()} aria-label={fmt(c.camera, { title: m.title })}>
                        <Ic d={P.camera} />
                      </button>
                    </>
                  )}
                  {s.st === "done" && !busy && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSlot(i, { file: null, st: "empty", pct: 0 })} aria-label={fmt(c.removeFor, { title: m.title })}>
                      {c.remove}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <p className="small muted row" style={{ gap: 8 }}>
            <Ic d={P.camera} className="ic ic-sm" />
            {c.photoTip}
          </p>
        </fieldset>

        <fieldset className="stack-16" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="h4" style={{ marginBottom: 6 }}>
            {c.amounts} <span className="muted" style={{ fontFamily: "var(--font-body)", fontWeight: 500, fontSize: 17 }}>{c.optional}</span>
          </legend>
          <p className="small muted" style={{ marginBottom: 4 }}>{c.amountsHelp}</p>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="claimed">{c.claimed}</label>
              <div className="input-prefix">
                <span aria-hidden="true">₹</span>
                <input id="claimed" name="claimed" className="input" inputMode="numeric" autoComplete="off" placeholder={c.claimedPh} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="paid">{c.paid}</label>
              <div className="input-prefix">
                <span aria-hidden="true">₹</span>
                <input id="paid" name="paid" className="input" inputMode="numeric" autoComplete="off" placeholder={c.paidPh} />
              </div>
            </div>
          </div>
        </fieldset>

        <div className="stack-16">
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!enabled || busy} aria-busy={busy}>
            {c.submit}
            <Ic d={P.arrow} />
          </button>
          <p className="small muted row" style={{ gap: 10, justifyContent: "center", textAlign: "center" }}>
            <Ic d={P.lock} className="ic ic-sm" />
            {c.privacy}
          </p>
        </div>
      </form>
    </div>
  );
}

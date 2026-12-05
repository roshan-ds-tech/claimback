"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Providers";
import { Dialog } from "@/components/ui/Dialog";
import { AskPanel } from "./AskPanel";
import { ComplaintDialog } from "./ComplaintDialog";
import { Ic, P, VerdictBadge } from "@/components/ui/icons";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { useSpeech } from "@/components/ui/useSpeech";
import { findingText, templateExplanation } from "@/lib/copy";
import { caseRef, fmtDate, inr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt, LANG_LABEL } from "@/lib/i18n/dict";
import { icsFor } from "@/lib/ics";
import { templateLetter, type LetterFacts } from "@/lib/letters";
import { LINKS } from "@/lib/links";
import { plan as makePlan } from "@/lib/rules";
import { LANGS, type CaseEvent, type CaseView, type Finding, type Lang, type Level } from "@/lib/types";

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Kannada/Hindi letters are printed by the browser, which shapes Indic text correctly. */
function printLetter(body: string, lang: Lang) {
  const w = window.open("", "_blank");
  if (!w) return false;
  const esc = body.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  w.document.write(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Appeal letter</title><style>body{font:16px/1.7 "Noto Sans Kannada","Noto Sans Devanagari",system-ui,sans-serif;margin:48px;white-space:pre-wrap;color:#121212}@page{margin:20mm}</style></head><body>${esc}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
  return true;
}

function Quote({ text, line }: { text: string; line: string }) {
  const i = text.indexOf(line);
  if (i < 0)
    return (
      <>
        <p className="small muted doc-text">{text}</p>
        <p style={{ fontSize: 18, lineHeight: 1.7, fontWeight: 600 }}>
          <mark className="hl-mark">{line}</mark>
        </p>
      </>
    );
  return (
    <p className="doc-text">
      {text.slice(0, i)}
      <mark className="hl-mark" style={{ fontWeight: 600 }}>
        {line}
      </mark>
      {text.slice(i + line.length)}
    </p>
  );
}

export function ResultView({ initial }: { initial: CaseView }) {
  const { d, lang } = useI18n();
  const r = d.result;
  const toast = useToast();
  const router = useRouter();
  const view = initial;
  const verdict = view.verdict ?? "worth";
  const isSample = view.is_sample;

  // ---------- explanation in the current language ----------
  const expl = useMemo(() => {
    const facts = { claimed_amount: view.claimed_amount, approved_amount: view.approved_amount, decision: (view.approved_amount ?? 0) > 0 ? ("partial_cut" as const) : ("full_rejection" as const) };
    if (view.explanation && view.language === lang) return view.explanation;
    return templateExplanation(verdict, view.findings, facts, view.reason_type ?? "other", lang);
  }, [view, lang, verdict]);

  const shown: Finding[] = useMemo(() => {
    const list = verdict === "valid" ? view.findings : view.findings.filter((f) => f.strength !== "valid");
    return list.slice(0, 3);
  }, [view.findings, verdict]);
  const textFor = (f: Finding) => {
    const g = view.language === lang ? expl.reasons.find((x) => x.key === f.key) : null;
    return g ? { title: g.title, body: g.body } : findingText(f, lang);
  };

  // ---------- read aloud ----------
  const speech = useSpeech(lang);
  const readText = [d.common.verdict[verdict], expl.sentence, expl.meaning, ...shown.map((f) => textFor(f).title)].join(". ");

  // ---------- proof toggles and letter options ----------
  const [openProof, setOpenProof] = useState<string | null>(null);
  const [showOpts, setShowOpts] = useState(false);

  // ---------- terms ----------
  const [term, setTerm] = useState<number | null>(null);

  // ---------- viewer ----------
  const [viewer, setViewer] = useState<Finding | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeViewer = useCallback(() => setViewer(null), []);
  const vDoc = viewer ? view.docs.find((x) => x.kind === viewer.source_doc) : null;
  const vPage = vDoc?.pages.find((p) => p.page === (viewer?.page ?? 1)) ?? vDoc?.pages[0];
  const vPages = vDoc ? Math.max(...vDoc.pages.map((p) => p.page)) : 1;

  // ---------- events and deadlines ----------
  const evKey = `cb_sample_events_${view.slug ?? view.id}`;
  const [events, setEvents] = useState<CaseEvent[]>(view.events);
  useEffect(() => {
    if (!isSample) return;
    try {
      const saved = JSON.parse(localStorage.getItem(evKey) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tracker events saved in this browser, read after mount
      if (Array.isArray(saved) && saved.length) setEvents(saved);
    } catch {}
  }, [isSample, evKey]);
  const p = makePlan({ rejectionDate: view.rejection_date, events, disputed: view.disputed_amount });
  const sentOn = events.find((e) => e.type === "sent_to_company")?.happened_on ?? null;
  const addEvent = async (type: CaseEvent["type"]) => {
    const today = new Date().toISOString().slice(0, 10);
    if (isSample) {
      const next = [...events, { type, happened_on: today }];
      setEvents(next);
      try {
        localStorage.setItem(evKey, JSON.stringify(next));
      } catch {}
      toast(r.toast.sent);
      return;
    }
    const res = await fetch(`/api/cases/${view.id}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, happened_on: today }) });
    if (!res.ok) return toast(r.toast.fail);
    const json = await res.json();
    setEvents(json.events);
    toast(r.toast.sent);
  };

  // ---------- letter ----------
  const facts: LetterFacts = {
    insurer: view.insurer, grievance_email: view.grievance_email, policy_number: view.policy_number, claim_number: view.claim_number,
    patient: view.patient, treatment: view.treatment, rejection_date: view.rejection_date, claimed_amount: view.claimed_amount,
    approved_amount: view.approved_amount, sent_on: sentOn, files: view.docs.map((x) => x.kind),
  };
  const [level, setLevel] = useState<Level>(p.level === "company" ? "company" : p.level);
  const [fileOpen, setFileOpen] = useState(false);
  const [active, setActive] = useState("sec-meaning");
  useEffect(() => {
    const ids = ["sec-meaning", "sec-why", "sec-next", "sec-ask", "sec-ladder"];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  const [fileLevel, setFileLevel] = useState<Level>(level);
  const [filed, setFiled] = useState(view.complaints ?? []);
  const openFile = (lv: Level) => {
    setFileLevel(lv);
    setFileOpen(true);
  };
  // Reminder emails link to /case/<id>?file=bima_bharosa: open the complaint form at that level.
  useEffect(() => {
    const lv = new URLSearchParams(window.location.search).get("file");
    if (lv === "company" || lv === "bima_bharosa" || lv === "ombudsman") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- open the complaint dialog from the ?file= link once
      setFileLevel(lv);
      setFileOpen(true);
    }
  }, []);
  const [letterLang, setLetterLang] = useState<Lang>(lang);
  const initialBody = view.letter && view.letter.language === lang && view.letter.level === level ? view.letter.body : templateLetter({ level, lang, verdict, facts, findings: view.findings });
  const [body, setBody] = useState(initialBody);
  const [making, setMaking] = useState(false);
  const [showLetter, setShowLetter] = useState(verdict !== "valid");
  const [copied, setCopied] = useState(false);

  const makeLetter = async (lv: Level, lg: Lang) => {
    setLevel(lv);
    setLetterLang(lg);
    if (isSample) {
      setBody(templateLetter({ level: lv, lang: lg, verdict, facts, findings: view.findings }));
      return;
    }
    setMaking(true);
    try {
      const res = await fetch(`/api/cases/${view.id}/letter`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ level: lv, language: lg }) });
      if (!res.ok) throw new Error();
      setBody((await res.json()).body);
    } catch {
      setBody(templateLetter({ level: lv, lang: lg, verdict, facts, findings: view.findings }));
    } finally {
      setMaking(false);
    }
  };

  const subject = `Appeal: claim ${view.claim_number ?? ""}`.trim();
  const mailto = `mailto:${level === "company" ? (view.grievance_email ?? "") : level === "bima_bharosa" ? LINKS.bimaBharosa.email : ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(body)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
      toast(r.toast.copied);
    } catch {
      toast(r.toast.fail);
    }
  };
  const pdf = async () => {
    if (/[^\u0000-ɏ -⃏₹]/.test(body)) {
      if (printLetter(body, letterLang)) toast(r.toast.pdf);
      return;
    }
    const res = await fetch(`/api/cases/${view.id}/letter.pdf`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) });
    if (!res.ok) return toast(r.toast.fail);
    download(`claimback-letter-${view.claim_number?.replace(/\W+/g, "-") ?? "appeal"}.pdf`, await res.blob());
    toast(r.toast.pdf);
  };
  const calendar = async () => {
    const date = p.next.date ?? p.companyReplyBy;
    if (!date) return;
    if (!isSample) {
      const res = await fetch(`/api/cases/${view.id}/calendar.ics`);
      if (!res.ok) return toast(r.toast.fail);
      download("claimback-deadline.ics", await res.blob());
    } else {
      const ics = icsFor({ uid: view.id, date, title: `ClaimBack: reply due for claim ${view.claim_number ?? ""}`, description: `If ${view.insurer ?? "the insurer"} has not replied, complain on IRDAI Bima Bharosa: ${LINKS.bimaBharosa.href} or call 155255.`, url: `${location.origin}/case/${view.id}` });
      download("claimback-deadline.ics", new Blob([ics], { type: "text/calendar" }));
    }
    toast(r.toast.calendar);
  };
  const del = async () => {
    if (!window.confirm(r.deleteConfirm)) return;
    const res = await fetch(`/api/cases/${view.id}`, { method: "DELETE" });
    if (!res.ok) return toast(r.toast.fail);
    toast(r.toast.deleted);
    router.push("/cases");
  };

  // ---------- money ----------
  const claimed = view.claimed_amount ?? 0;
  const paid = view.approved_amount ?? 0;
  const cut = view.disputed_amount ?? Math.max(0, claimed - paid);
  const paidPct = claimed > 0 ? (paid / claimed) * 100 : 0;
  const cutCls = verdict === "valid" ? "cut-grey" : "cut";
  const cutLabel = verdict === "valid" ? r.notCovered : r.disputed;

  const docsList = [
    fmt(r.docsList.letter, { date: fmtDate(view.rejection_date) }),
    r.docsList.policy,
    ...(view.findings.some((f) => f.key === "five_year") ? [r.docsList.renewals] : []),
    r.docsList.discharge,
    r.docsList.bill,
    r.docsList.id,
    ...(verdict === "valid" || view.reason_type === "not_medically_necessary" ? [r.docsList.doctor] : []),
  ];

  const nextHead = level === "company" ? r.next.company : level === "bima_bharosa" ? r.next.bima_bharosa : r.next.ombudsman;
  const nextSub = level === "company" ? r.next.companySub : level === "bima_bharosa" ? r.next.bima_bharosaSub : r.next.ombudsmanSub;
  const daysLeft = p.next.daysLeft;

  const letterCard = (
    <>
      <div className="rv-opts">
        <p className="small"><span className="muted">{r.letterFor}:</span> <b>{r.next.levels[level]}</b> · <b>{LANG_LABEL[letterLang]}</b></p>
        <button type="button" className="rv-see" aria-expanded={showOpts} aria-controls="letter-opts" onClick={() => setShowOpts(!showOpts)}>{r.options}</button>
      </div>
      {showOpts && (
        <div id="letter-opts" className="row fade-up" style={{ gap: 16, alignItems: "flex-end" }}>
          <div className="field" style={{ minWidth: 200 }}>
            <label htmlFor="level">{r.next.level}</label>
            <select id="level" className="input" value={level} onChange={(e) => makeLetter(e.target.value as Level, letterLang)}>
              {(["company", "bima_bharosa", ...(p.ombudsmanAvailable ? ["ombudsman"] : [])] as Level[]).map((lv) => (
                <option key={lv} value={lv}>{r.next.levels[lv]}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ minWidth: 140 }}>
            <label htmlFor="letter-lang">{r.next.lang}</label>
            <select id="letter-lang" className="input" value={letterLang} onChange={(e) => makeLetter(level, e.target.value as Lang)}>
              {LANGS.map((l) => (
                <option key={l} value={l}>{LANG_LABEL[l]}</option>
              ))}
            </select>
          </div>
        </div>
      )}
      <div className="field">
        <label htmlFor="letter">{r.next.letterLabel}</label>
        <textarea id="letter" className="letter-box" lang={letterLang} value={making ? r.next.making : body} onChange={(e) => setBody(e.target.value)} aria-busy={making} disabled={making} />
        <p className="help">{r.next.brackets}</p>
      </div>
      <div className="row rv-actions" style={{ gap: 10 }}>
        <a className="btn btn-secondary btn-sm" href={mailto} onClick={() => toast(r.toast.email)}>
          <Ic d={P.mail} />
          {r.next.email}
        </a>
        <button type="button" className="btn btn-secondary btn-sm" onClick={pdf}>
          <Ic d={P.download} />
          {r.next.pdf}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
          <Ic d={P.copy} />
          {copied ? r.next.copied : r.next.copy}
        </button>
        <a className="btn btn-secondary btn-sm" href={wa} {...ext}>
          <Ic d={P.chat} />
          {r.next.whatsapp}
        </a>
      </div>
      <p className="small muted">{level === "company" ? (view.grievance_email ? fmt(r.next.emailTo, { email: view.grievance_email }) : r.next.emailNone) : level === "bima_bharosa" ? fmt(r.next.emailTo, { email: LINKS.bimaBharosa.email }) : ""}</p>
    </>
  );

  const pctPaid = Math.round(paidPct);

  const JUMPS = [
    { id: "sec-meaning", label: r.jumpTo.meaning },
    { id: "sec-why", label: r.jumpTo.why },
    { id: "sec-next", label: r.jumpTo.next },
    { id: "sec-ask", label: r.jumpTo.ask },
    { id: "sec-ladder", label: r.jumpTo.help },
  ];

  return (
    <div className="rv">
      {/* ── Verdict header: full width, no card ── */}
      <header className="rv-head" aria-labelledby="verdict-h">
        <div className="wrap">
          <div className="rv-crumbs">
            <Link className="rv-back" href="/">
              <span style={{ display: "grid", transform: "rotate(180deg)" }}><Ic d={P.arrow} className="ic ic-sm" /></span>
              {d.common.back}
            </Link>
            <span className="mono rv-ref">{isSample ? r.sampleLine : fmt(r.caseLine, { ref: caseRef(view.id, view.created_at), date: fmtDate(view.created_at) })}</span>
          </div>
          <div className="rv-hero">
            <div className="stack-24">
              <div className="row" style={{ gap: 12 }}>
                <VerdictBadge v={verdict} label={d.common.verdict[verdict]} stamp />
                {speech.available && (
                  <button type="button" className="btn btn-ghost btn-sm" aria-pressed={speech.speaking} onClick={() => (speech.speaking ? speech.stop() : speech.speak(readText))}>
                    <Ic d={P.speaker} />
                    {speech.speaking ? r.stop : r.read}
                  </button>
                )}
              </div>
              <h1 id="verdict-h" className="rv-title">{expl.sentence}</h1>
            </div>
            {claimed > 0 && (
              <div className="rv-receipt" aria-label={fmt(r.barLabel, { c: inr(claimed), p: inr(paid), l: cutLabel, d: inr(cut) })}>
                <div className="rv-row"><span>{r.claimed}</span><NumberTicker className="num" prefix="₹" value={claimed} /></div>
                <div className="rv-row"><span>{r.paid}</span><NumberTicker className="num" prefix="₹" value={paid} /></div>
                <div className="rbar" aria-hidden="true">
                  <span className="paid" style={{ width: `${paidPct}%` }} />
                  <span className={cutCls} style={{ width: `${100 - paidPct}%` }} />
                </div>
                <div className="rv-row rv-total"><span>{cutLabel}</span><NumberTicker className="num" prefix="₹" value={cut} /></div>
                <p className="mono rv-pct">{pctPaid}% paid · {100 - pctPaid}% {cutLabel.toLowerCase()}</p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* At a glance + jump links: the page is long, so the next step and every section are one tap away. */}
      <nav className="rv-jump" aria-label={r.jump}>
        <div className="wrap rv-jump-in">
          <p className="rv-jump-next">
            <span className={`rv-jump-dot v-${verdict}`} aria-hidden="true" />
            <b>{r.next.eyebrow}:</b> <span>{verdict === "valid" ? r.valid.h : nextHead}</span>
            {daysLeft !== null && p.stage === "waiting_company" && <span className="chip chip-yellow">{daysLeft >= 0 ? fmt(r.next.left, { n: daysLeft }) : r.next.overdue}</span>}
          </p>
          <ol className="rv-jump-links">
            {JUMPS.map((j, i) => (
              <li key={j.id}>
                <a href={`#${j.id}`} className={active === j.id ? "on" : ""} aria-current={active === j.id ? "location" : undefined}>
                  <span className="mono">0{i + 1}</span> {j.label}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      <div className="wrap rv-body">
        <div className="rv-main">
          {/* 01 · Meaning */}
          <section id="sec-meaning" className="rsec" aria-labelledby="mean-h">
            <p className="rsec-n mono">01</p>
            <div className="stack-16">
              <h2 id="mean-h" className="rsec-h">{r.meaningH}</h2>
              <p className="rv-meaning">{expl.meaning}</p>
              {expl.terms.length > 0 && (
                <div className="stack-12" style={{ paddingTop: 4 }}>
                  <p className="label muted">{r.termsHelp}</p>
                  <div className="row" style={{ gap: 8 }}>
                    {expl.terms.map((tm, i) => (
                      <button key={tm.word} type="button" className="term-chip" aria-pressed={term === i} onClick={() => setTerm(term === i ? null : i)}>
                        {tm.word}
                      </button>
                    ))}
                  </div>
                  <div aria-live="polite">
                    {term !== null && expl.terms[term] && (
                      <p className="rv-term fade-up"><b>{expl.terms[term].word}</b> = {expl.terms[term].meaning}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 02 · Reasons */}
          <section id="sec-why" className="rsec" aria-labelledby="why-h">
            <p className="rsec-n mono">02</p>
            <div className="stack-24">
              <div className="stack-8">
                <h2 id="why-h" className="rsec-h">{verdict === "valid" ? r.whyValidH : r.whyH}</h2>
                {verdict === "valid" && <p className="small muted">{r.whyValidSub}</p>}
                {view.needs_check && <p className="rv-note small">{r.checkNote}</p>}
              </div>
              <ol className="rv-reasons">
                {shown.map((f, i) => {
                  const tx = textFor(f);
                  const hasDoc = f.quote && view.docs.some((x) => x.kind === f.source_doc && x.pages.length);
                  return (
                    <li key={f.key} className="rv-reason">
                      <span className="rv-rn">{i + 1}</span>
                      <div className="stack-12" style={{ minWidth: 0 }}>
                        <h3 className="rv-rt">{tx.title}</h3>
                        <p className="muted" style={{ fontSize: 17 }}>{tx.body}</p>
                        {f.quote && (
                          <div className="stack-12">
                            <button type="button" className="rv-proof-btn" aria-expanded={openProof === f.key} onClick={() => setOpenProof(openProof === f.key ? null : f.key)}>
                              <Ic d={P.file} className="ic ic-sm" />
                              <span className="u">{openProof === f.key ? r.hideProof : r.proof}</span>
                              <span className="mono rv-src">{f.source_doc ? r.src[f.source_doc] : ""}{f.page ? ` · ${fmt(d.common.page, { n: f.page })}` : ""}</span>
                            </button>
                            {openProof === f.key && (
                              <figure className="rv-quote fade-up">
                                <blockquote><p>“<span className="hl">{f.quote}</span>”</p></blockquote>
                                {hasDoc && (
                                  <button type="button" className="rv-see" onClick={() => setViewer(f)}>
                                    {r.seeLine}
                                    <Ic d={P.arrow} className="ic ic-sm" />
                                  </button>
                                )}
                              </figure>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
                {verdict === "valid" && view.reason_type === "exclusion" && (
                  <li className="rv-reason">
                    <span className="rv-rn">{shown.length + 1}</span>
                    <div className="stack-12">
                      <h3 className="rv-rt">{r.tipTitle}</h3>
                      <p className="muted" style={{ fontSize: 17 }}>{r.tipBody}</p>
                    </div>
                  </li>
                )}
              </ol>
            </div>
          </section>

          {/* 03 · Next step: the one dark panel on the page */}
          <section id="sec-next" className="rsec rsec-flat" aria-labelledby="next-h">
            <div className="rv-next">
              {verdict !== "valid" ? (
                <>
                  <div className="stack-8">
                    <p className="mono rv-kicker">03 · {r.next.eyebrow}</p>
                    <h2 id="next-h" className="rv-next-h">{nextHead}</h2>
                    <p className="rv-next-sub">{nextSub}</p>
                  </div>
                  <div className="rv-send">
                    <div className="stack-4">
                      <p className="rv-file-h">{r.file.ctaH}</p>
                      <p className="small rv-dim">{r.file.ctaSub}</p>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openFile(level)}>
                      <Ic d={P.send} />
                      {r.file.cta}
                    </button>
                  </div>
                  <div className="rv-paper">{letterCard}</div>
                  {p.stage === "not_sent" ? (
                    <div className="rv-sent">
                      <div className="stack-8">
                        <p style={{ fontWeight: 700 }}>{r.next.sentQ}</p>
                        <p className="small rv-dim">{r.next.sentHelp}</p>
                      </div>
                      <button type="button" className="btn btn-sm rv-sent-btn" onClick={() => addEvent("sent_to_company")}>
                        <Ic d={P.send} />
                        {r.next.sent}
                      </button>
                    </div>
                  ) : (
                    <div className="rv-track fade-up" aria-live="polite">
                      <div className="row-between">
                        <p style={{ fontWeight: 700, fontSize: 19 }}>{r.next.tracker}</p>
                        {p.stage === "waiting_company" && daysLeft !== null && <span className="chip chip-yellow">{daysLeft >= 0 ? fmt(r.next.left, { n: daysLeft }) : r.next.overdue}</span>}
                      </div>
                      <ol className="rv-steps">
                        <li className="done"><span className="d" /><div><p>{r.next.steps.sent}</p><p className="small rv-dim">{fmtDate(sentOn)}</p></div></li>
                        <li className={p.stage === "waiting_company" ? "on" : "done"}><span className="d" /><div><p>{p.stage === "waiting_company" ? r.next.steps.wait : r.next.steps.replied}</p><p className="small rv-dim">{fmt(r.next.steps.waitBy, { date: fmtDate(p.companyReplyBy) })}</p></div></li>
                        <li className={p.stage === "waiting_company" ? "" : "on"}><span className="d" /><div><p>{r.next.steps.after}</p><p className="small rv-dim">{r.next.steps.afterBody}</p>{p.ombudsmanFileBy && <p className="small rv-dim">{fmt(r.next.steps.ombudsmanBy, { date: fmtDate(p.ombudsmanFileBy) })}</p>}</div></li>
                      </ol>
                      <div className="row" style={{ gap: 10 }}>
                        <button type="button" className="btn btn-sm rv-sent-btn" onClick={calendar}><Ic d={P.cal} />{r.next.calendar}</button>
                        {p.stage === "waiting_company" && (
                          <button type="button" className="btn btn-sm rv-ghost" onClick={async () => { await addEvent("reply_received"); makeLetter("bima_bharosa", letterLang); openFile("bima_bharosa"); }}>{r.next.replied}</button>
                        )}
                        {!isSample && <Link className="btn btn-sm rv-ghost" href="/cases">{r.next.seeCases}</Link>}
                      </div>
                    </div>
                  )}
                  {filed.length > 0 && (
                    <div className="rv-filed">
                      <p className="rv-file-h">{r.file.history}</p>
                      <ul>
                        {filed.map((c) => (
                          <li key={c.created_at + c.level}>
                            <span>{r.file.levels[c.level].t}</span>
                            <span className="rv-dim mono small">{c.recipient}</span>
                            <span className="rv-dim small">{fmtDate(c.created_at.slice(0, 10))}</span>
                            <span className={`chip ${c.status === "sent" ? "chip-yellow" : ""}`}>{r.file.status[c.status]}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="stack-8">
                    <p className="mono rv-kicker">03 · {r.valid.eyebrow}</p>
                    <h2 id="next-h" className="rv-next-h">{r.valid.h}</h2>
                    <p className="rv-next-sub">{r.valid.sub}</p>
                  </div>
                  <ul className="rv-valid">
                    {r.valid.items.map((it, i) => (
                      <li key={it.title}>
                        <span className="rv-vi"><Ic d={[P.file, P.mail, P.phone][i]} className="ic ic-sm" /></span>
                        <div className="stack-8"><p style={{ fontWeight: 700 }}>{it.title}</p><p className="small rv-dim">{it.body}</p></div>
                      </li>
                    ))}
                  </ul>
                  {!showLetter ? (
                    <div className="row" style={{ gap: 10 }}>
                      <button type="button" className="btn rv-sent-btn" onClick={() => setShowLetter(true)}>{r.valid.draft}</button>
                      <Link className="btn rv-ghost" href="/check">{r.valid.another}</Link>
                    </div>
                  ) : (
                    <>
                      <div className="rv-send">
                        <div className="stack-4">
                          <p className="rv-file-h">{r.file.ctaH}</p>
                          <p className="small rv-dim">{r.file.ctaSub}</p>
                        </div>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => openFile(level)}>
                          <Ic d={P.send} />
                          {r.file.cta}
                        </button>
                      </div>
                      <div className="rv-paper">{letterCard}</div>
                    </>
                  )}
                </>
              )}
            </div>
          </section>

          {/* 04 · Ask about your policy */}
          <section id="sec-ask" className="rsec" aria-labelledby="ask-h">
            <p className="rsec-n mono">04</p>
            <div className="stack-16">
              <div className="stack-8">
                <h2 id="ask-h" className="rsec-h">{r.ask.h}</h2>
                <p className="small muted">{r.ask.sub}</p>
              </div>
              <AskPanel caseId={view.id} />
            </div>
          </section>

          {/* 05 · Ladder */}
          <section id="sec-ladder" className="rsec rsec-help" aria-label={r.moreHelp}>
            <p className="rsec-n mono">05</p>
            <div className="stack-16">
            <h2 className="rsec-h">{r.moreHelp}</h2>
            <details className="fold rv-fold">
              <summary>
                <span className="stack-8" style={{ padding: "4px 0" }}>
                  <span className="rv-lt">{r.ladder.h}</span>
                  <span className="small muted">{r.ladder.sub}</span>
                </span>
                <span className="chev" aria-hidden="true"><Ic d={P.chev} /></span>
              </summary>
              <ol className="rv-ladder">
                <li>
                  <p className="rv-lt">{r.ladder.bima}</p>
                  <p className="small muted">{r.ladder.bimaWhen}</p>
                  <p className="small">{r.ladder.bimaMeta}</p>
                  <a className="link label" href={LINKS.bimaBharosa.href} {...ext}>{LINKS.bimaBharosa.label} · 155255</a>
                </li>
                <li>
                  <p className="rv-lt">{r.ladder.omb}</p>
                  {p.ombudsmanAvailable ? (
                    <>
                      <p className="small muted">{r.ladder.ombWhen}</p>
                      <p className="small">{r.ladder.ombMeta}</p>
                      <a className="link label" href={LINKS.ombudsman.href} {...ext}>{LINKS.ombudsman.label}</a>
                    </>
                  ) : (
                    <p className="small muted">{r.ladder.ombNo}</p>
                  )}
                </li>
                <li>
                  <p className="rv-lt">{r.ladder.con}</p>
                  <p className="small muted">{r.ladder.conWhen}</p>
                  <p className="small">{r.ladder.conMeta}</p>
                  <a className="link label" href={LINKS.consumer.href} {...ext}>{LINKS.consumer.label}</a>
                </li>
              </ol>
              <p className="small muted" style={{ paddingBottom: 8 }}>{r.ladder.foot}</p>
            </details>
            <details className="fold rv-fold">
              <summary>
                <span className="stack-8" style={{ padding: "4px 0" }}>
                  <span className="rv-lt">{r.docsH}</span>
                  <span className="small muted">{fmt(r.docsSub, { n: docsList.length })}</span>
                </span>
                <span className="chev" aria-hidden="true"><Ic d={P.chev} /></span>
              </summary>
              <div className="rv-docs">
                {docsList.map((x) => (
                  <label key={x} className="check-row">
                    <input type="checkbox" />
                    <span className="small">{x}</span>
                  </label>
                ))}
              </div>
            </details>
            </div>
          </section>

          <p className="small muted rv-disc">{d.common.disclaimer}</p>
        </div>

        {/* Aside: on-this-page + case file */}
        <aside className="rv-aside" aria-label={r.summary}>
          <div className="rv-file">
            <p className="mono rv-kicker" style={{ color: "var(--muted)" }}>{r.summary}</p>
            <dl>
              {[
                [r.insurer, view.insurer],
                [r.patient, view.patient],
                [r.claimNo, view.claim_number],
                [r.treatment, view.treatment],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v ?? "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="stack-8">
              <p className="label muted">{r.files}</p>
              <ul className="rv-files">
                {view.files.map((f) => (
                  <li key={f}><Ic d={P.file} className="ic ic-sm" /><span>{f}</span></li>
                ))}
              </ul>
              <p className="label row" style={{ gap: 6, fontWeight: 500, color: "var(--muted)" }}><Ic d={P.check} className="ic ic-sm" />{r.deleted}</p>
            </div>
            {!isSample && (
              <div className="stack-8">
                <Link className="btn btn-secondary btn-sm btn-block" href="/cases">{r.save}</Link>
                <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={del}><Ic d={P.trash} className="ic ic-sm" />{r.delete}</button>
              </div>
            )}
          </div>
          <a className="rv-help" href={LINKS.nalsa.href} {...ext}>
            <Ic d={P.phone} className="ic ic-sm" />
            <span><b>{r.help}</b> {r.helpBody}</span>
          </a>
        </aside>
      </div>

      <ComplaintDialog
        open={fileOpen}
        onClose={() => setFileOpen(false)}
        view={view}
        initialLevel={fileLevel}
        ombudsmanAvailable={p.ombudsmanAvailable}
        lang={letterLang}
        facts={facts}
        currentBody={body}
        currentLevel={level}
        onFiled={(evs, c) => {
          setEvents(evs);
          setFiled((f) => [c, ...f]);
        }}
        onSampleFiled={(type) => addEvent(type)}
      />
      <Dialog open={Boolean(viewer)} onClose={closeViewer} labelledBy="viewer-h" initialFocus={closeRef}>
        {viewer && (
          <>
            <div className="row-between" style={{ padding: "18px 20px 18px 28px", borderBottom: "1px solid var(--line)", position: "sticky", top: 0, background: "var(--surface)", zIndex: 1 }}>
              <div className="stack-8" style={{ gap: 2 }}>
                <p id="viewer-h" style={{ fontWeight: 700 }}>{vDoc?.name ?? (viewer.source_doc ? r.src[viewer.source_doc] : "")}</p>
                <p className="label muted" style={{ fontWeight: 500 }}>{fmt(r.viewer.lineHl, { n: vPage?.page ?? viewer.page ?? 1 })}</p>
              </div>
              <button ref={closeRef} type="button" className="icon-btn" aria-label={r.viewer.close} onClick={closeViewer}>
                <Ic d={P.x} />
              </button>
            </div>
            <div style={{ padding: 28, background: "var(--surface-2)" }}>
              <div className="paper" style={{ boxShadow: "var(--shadow-2)", gap: 16 }}>
                <div className="row-between">
                  <span className="label muted" style={{ fontWeight: 500 }}>{view.insurer}</span>
                  <span className="label muted" style={{ fontWeight: 500 }}>{fmt(d.common.page, { n: vPage?.page ?? 1 })}</span>
                </div>
                <Quote text={vPage?.text ?? ""} line={viewer.quote ?? ""} />
              </div>
            </div>
            <div className="row-between" style={{ padding: "16px 28px" }}>
              <span className="label muted" style={{ fontWeight: 500 }}>{fmt(r.viewer.of, { n: vPage?.page ?? 1, m: vPages })}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={closeViewer}>{r.viewer.back}</button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}

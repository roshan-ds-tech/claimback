"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState } from "react";
import { Accent } from "@/components/ui/Accent";
import { Ic, P } from "@/components/ui/icons";
import { addDays, fmtDate, isoDay } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { LINKS } from "@/lib/links";
import { plan } from "@/lib/rules";
import type { CaseEvent } from "@/lib/types";

const HREF = [null, LINKS.bimaBharosa, LINKS.ombudsman, LINKS.consumer];
type Wrote = "no" | "yes";
type Reply = "waiting" | "noReply" | "replied";
type State = "done" | "now" | "later" | "skip";
const ease = [0.22, 1, 0.36, 1] as const;

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="stack-12">
      <p style={{ fontWeight: 700 }} id={id}>{label}</p>
      <div className="choice" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}>
            {value === o.v && <motion.span layoutId={`choice-${id}`} className="choice-pill" transition={{ duration: 0.32, ease }} />}
            <span style={{ position: "relative" }}>{o.l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * "Where to complain", made reactive: answer 2–3 questions and the ladder re-orders itself,
 * highlights your next step and shows real deadlines from our rules engine (lib/rules.ts → plan()).
 */
export function Ladder() {
  const { d } = useI18n();
  const t = d.home.ladder;
  const reduce = useReducedMotion();
  const [wrote, setWrote] = useState<Wrote>("no");
  const [reply, setReply] = useState<Reply>("waiting");
  const [big, setBig] = useState<"no" | "yes">("no");

  const today = isoDay(new Date());
  const p = useMemo(() => {
    const events: CaseEvent[] = [];
    if (wrote === "yes") events.push({ type: "sent_to_company", happened_on: reply === "noReply" ? addDays(today, -15) : today });
    if (wrote === "yes" && reply === "replied") events.push({ type: "reply_received", happened_on: today });
    return plan({ rejectionDate: today, events, disputed: big === "yes" ? 60_00_000 : 1_00_000, today });
  }, [wrote, reply, big, today]);

  const states: State[] = (() => {
    const moved = wrote === "yes" && reply !== "waiting";
    return [
      moved ? "done" : "now",
      moved ? "now" : "later",
      big === "yes" ? "skip" : "later",
      "later",
    ] as State[];
  })();

  const deadline = (i: number): string | null => {
    if (i === 0) return wrote === "no" ? `${t.day0}: ${t.replyBy} ${fmtDate(addDays(today, 14))}` : reply === "waiting" ? `${t.replyBy} ${fmtDate(p.companyReplyBy)}` : null;
    if (i === 2 && p.ombudsmanFileBy) return `${t.fileBy} ${fmtDate(p.ombudsmanFileBy)}`;
    if (i === 3 && p.consumerFileBy) return `${t.fileBy} ${fmtDate(p.consumerFileBy)}`;
    return null;
  };

  return (
    <section className="section" aria-labelledby="ladder-h">
      <div className="wrap">
        <div className="row-between" style={{ alignItems: "end", marginBottom: 48 }}>
          <div className="sec-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="ladder-h" className="h2"><Accent text={t.h2} /></h2>
          </div>
          <p className="small muted" style={{ maxWidth: "36ch" }}>{t.pick}</p>
        </div>

        <div className="route">
          <div className="route-q stack-24">
            <Choice label={t.q1} value={wrote} onChange={setWrote} options={[{ v: "no", l: t.notYet }, { v: "yes", l: t.yes }]} />
            <AnimatePresence initial={false}>
              {wrote === "yes" && (
                <motion.div key="q2" initial={reduce ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={reduce ? undefined : { opacity: 0, height: 0 }} transition={{ duration: 0.32, ease }} style={{ overflow: "hidden" }}>
                  <Choice label={t.q2} value={reply} onChange={setReply} options={[{ v: "waiting", l: t.waiting }, { v: "noReply", l: t.noReply }, { v: "replied", l: t.replied }]} />
                </motion.div>
              )}
            </AnimatePresence>
            <Choice label={t.q3} value={big} onChange={setBig} options={[{ v: "no", l: t.no }, { v: "yes", l: t.yes }]} />
            <hr className="divider" />
            <p className="row small" style={{ gap: 10 }}><Ic d={P.phone} /><span><b>{t.legal}</b> {t.legalV}</span></p>
            <p className="row small" style={{ gap: 10, alignItems: "flex-start", flexWrap: "nowrap" }}><Ic d={P.alert} /><span><b>{t.beware}</b> {t.bewareV}</span></p>
          </div>

            <ol className="route-list" aria-live="polite">
              {t.stairs.map((s, i) => {
                const st = states[i];
                const link = HREF[i];
                const dl = deadline(i);
                return (
                  <li key={s.title} className={`rstep r-${st}`} aria-current={st === "now" ? "step" : undefined}>
                    <span className="rnum">{st === "done" ? <Ic d={P.check} className="ic ic-sm" /> : i + 1}</span>
                    <div className="stack-8" style={{ minWidth: 0, flex: 1 }}>
                      <div className="row-between" style={{ gap: 8 }}>
                        <p className="rtitle">{s.title}</p>
                        {st === "now" ? (
                          <motion.span layoutId="rec-tag" className="chip chip-yellow" transition={{ duration: 0.4, ease }}>{t.rec}</motion.span>
                        ) : (
                          <span className="chip chip-outline">{st === "done" ? t.done : st === "skip" ? t.skip : t.later}</span>
                        )}
                      </div>
                      <AnimatePresence initial={false}>
                        {st === "now" && (
                          <motion.div key="body" initial={reduce ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={reduce ? undefined : { opacity: 0, height: 0 }} transition={{ duration: 0.36, ease }} style={{ overflow: "hidden" }}>
                            <div className="stack-12" style={{ paddingTop: 6 }}>
                              <p>{s.what}</p>
                              <dl className="rmeta">
                                <div><dt>{t.when}</dt><dd>{s.when}</dd></div>
                                <div><dt>{t.cost}</dt><dd>{s.cost}</dd></div>
                                <div><dt>{t.phone}</dt><dd>{s.phone}</dd></div>
                              </dl>
                              {dl && <p className="rdead"><Ic d={P.cal} className="ic ic-sm" />{dl}</p>}
                              {link ? (
                                <a className="link" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<Ic d={P.ext} className="ic ic-sm" /></a>
                              ) : (
                                <p className="row small" style={{ gap: 8, fontWeight: 700, flexWrap: "nowrap", alignItems: "baseline" }}><span className="dot" style={{ flex: "none" }} />{t.writes}</p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {st !== "now" && <p className="small muted">{st === "skip" ? d.result.ladder.ombNo : dl ?? s.when}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
        </div>
      </div>
    </section>
  );
}

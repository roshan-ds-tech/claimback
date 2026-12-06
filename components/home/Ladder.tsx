"use client";
import { Collapse } from "@/components/ui/Collapse";
import { Ic, P } from "@/components/ui/Icons";
import { LINKS } from "@/lib/content/links";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { Choice } from "./ladder/Choice";
import { LadderStep } from "./ladder/LadderStep";
import { useLadderPlan } from "./ladder/useLadderPlan";
import { SectionHead } from "./SectionHead";

/** Where each step is filed online; the first (the insurer) is a letter, not a website. */
const HREF = [null, LINKS.bimaBharosa, LINKS.ombudsman, LINKS.consumer];

/**
 * "Where to complain", made reactive: answer 2–3 questions and the ladder re-orders itself, highlights your next
 * step and shows real deadlines from our rules engine (lib/engine/deadlines.ts → plan()).
 */
export function Ladder() {
  const { d } = useI18n();
  const t = d.home.ladder;
  const ladder = useLadderPlan();
  const deadlineText = (i: number) => {
    const dl = ladder.deadline(i);
    if (!dl) return null;
    if (dl.kind === "replyByFromToday") return `${t.day0}: ${t.replyBy} ${fmtDate(dl.date)}`;
    return `${dl.kind === "replyBy" ? t.replyBy : t.fileBy} ${fmtDate(dl.date)}`;
  };

  return (
    <section className="section" aria-labelledby="ladder-h">
      <div className="wrap">
        <div className="row-between u-items-end u-mb-48">
          <SectionHead id="ladder-h" eyebrow={t.eyebrow} title={t.h2} />
          <p className="small muted u-maxw-36ch">{t.pick}</p>
        </div>

        <div className="route">
          <div className="route-q stack-24">
            <Choice
              label={t.q1}
              value={ladder.wrote}
              onChange={ladder.setWrote}
              options={[
                { v: "no", l: t.notYet },
                { v: "yes", l: t.yes },
              ]}
            />
            <Collapse open={ladder.wrote === "yes"}>
              <Choice
                label={t.q2}
                value={ladder.reply}
                onChange={ladder.setReply}
                options={[
                  { v: "waiting", l: t.waiting },
                  { v: "noReply", l: t.noReply },
                  { v: "replied", l: t.replied },
                ]}
              />
            </Collapse>
            <Choice
              label={t.q3}
              value={ladder.big}
              onChange={ladder.setBig}
              options={[
                { v: "no", l: t.no },
                { v: "yes", l: t.yes },
              ]}
            />
            <hr className="divider" />
            <p className="row small u-gap-10">
              <Ic d={P.phone} />
              <span>
                <b>{t.legal}</b> {t.legalV}
              </span>
            </p>
            <p className="row small u-gap-10 u-items-flex-start u-flexwrap-nowrap">
              <Ic d={P.alert} />
              <span>
                <b>{t.beware}</b> {t.bewareV}
              </span>
            </p>
          </div>

          <ol className="route-list" aria-live="polite">
            {t.stairs.map((stair, i) => (
              <LadderStep
                key={stair.title}
                index={i}
                stair={stair}
                state={ladder.states[i]}
                deadline={deadlineText(i)}
                link={HREF[i]}
              />
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

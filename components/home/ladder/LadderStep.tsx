"use client";
import { motion } from "motion/react";
import { Collapse } from "@/components/ui/Collapse";
import { Ic, P } from "@/components/ui/Icons";
import { EASE_OUT } from "@/components/ui/motion";
import { useI18n } from "@/lib/i18n/client";
import type { StepState } from "./useLadderPlan";

type Stair = { title: string; what: string; when: string; cost: string; phone: string };

/** One rung: insurer, IRDAI, Ombudsman or consumer court. The recommended next step opens with its details. */
export function LadderStep({
  index,
  stair,
  state,
  deadline,
  link,
}: {
  index: number;
  stair: Stair;
  state: StepState;
  deadline: string | null;
  link: { href: string; label: string } | null;
}) {
  const { d } = useI18n();
  const t = d.home.ladder;
  const now = state === "now";
  const tag = state === "done" ? t.done : state === "skip" ? t.skip : t.later;
  return (
    <li className={`rstep r-${state}`} aria-current={now ? "step" : undefined}>
      <span className="rnum">{state === "done" ? <Ic d={P.check} className="ic ic-sm" /> : index + 1}</span>
      <div className="stack-8 u-minw-0 u-flex-1">
        <div className="row-between u-gap-8">
          <p className="rtitle">{stair.title}</p>
          {now ? (
            <motion.span layoutId="rec-tag" className="chip chip-yellow" transition={{ duration: 0.4, ease: EASE_OUT }}>
              {t.rec}
            </motion.span>
          ) : (
            <span className="chip chip-outline">{tag}</span>
          )}
        </div>
        <Collapse open={now} duration={0.36}>
          <div className="stack-12 u-pt-6">
            <p>{stair.what}</p>
            <dl className="rmeta">
              <div>
                <dt>{t.when}</dt>
                <dd>{stair.when}</dd>
              </div>
              <div>
                <dt>{t.cost}</dt>
                <dd>{stair.cost}</dd>
              </div>
              <div>
                <dt>{t.phone}</dt>
                <dd>{stair.phone}</dd>
              </div>
            </dl>
            {deadline && (
              <p className="rdead">
                <Ic d={P.cal} className="ic ic-sm" />
                {deadline}
              </p>
            )}
            {link ? (
              <a className="link" href={link.href} target="_blank" rel="noopener noreferrer">
                {link.label}
                <Ic d={P.ext} className="ic ic-sm" />
              </a>
            ) : (
              <p className="row small u-gap-8 u-fw-700 u-flexwrap-nowrap u-items-baseline">
                <span className="dot u-flex-none" />
                {t.writes}
              </p>
            )}
          </div>
        </Collapse>
        {!now && <p className="small muted">{state === "skip" ? d.result.ladder.ombNo : (deadline ?? stair.when)}</p>}
      </div>
    </li>
  );
}

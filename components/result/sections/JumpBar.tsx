"use client";
import { useScrollSpy } from "@/components/hooks/useScrollSpy";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { Verdict } from "@/lib/types";

const SECTION_IDS = ["sec-meaning", "sec-why", "sec-next", "sec-ask", "sec-ladder"] as const;

/** Sticky "at a glance" bar: the next step, the days left, and links to every section (the current one highlighted). */
export function JumpBar({
  verdict,
  nextHead,
  daysLeft,
}: {
  verdict: Verdict;
  nextHead: string;
  daysLeft: number | null;
}) {
  const { d } = useI18n();
  const r = d.result;
  const active = useScrollSpy(SECTION_IDS);
  const labels = [r.jumpTo.meaning, r.jumpTo.why, r.jumpTo.next, r.jumpTo.ask, r.jumpTo.help];

  return (
    <nav className="rv-jump" aria-label={r.jump}>
      <div className="wrap rv-jump-in">
        <p className="rv-jump-next">
          <span className={`rv-jump-dot v-${verdict}`} aria-hidden="true" />
          <b>{r.next.eyebrow}:</b> <span>{verdict === "valid" ? r.valid.h : nextHead}</span>
          {daysLeft !== null && (
            <span className="chip chip-yellow">
              {daysLeft >= 0 ? fmt(r.next.left, { n: daysLeft }) : r.next.overdue}
            </span>
          )}
        </p>
        <ol className="rv-jump-links">
          {SECTION_IDS.map((id, i) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className={active === id ? "on" : ""}
                aria-current={active === id ? "location" : undefined}
              >
                <span className="mono">0{i + 1}</span> {labels[i]}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

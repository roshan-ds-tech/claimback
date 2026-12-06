"use client";
import { useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";

/** Past this scroll depth the bar floats as a pill; above `SHOW_ALWAYS_PX` it never hides. */
const FLOAT_AT_PX = 24;
const SHOW_ALWAYS_PX = 120;
/** Travel needed before the bar hides (scrolling down) or comes back (scrolling up). */
const HIDE_AFTER_PX = 48;
const SHOW_AFTER_PX = 32;

/**
 * Floating and hidden states for the navbar. Direction is decided on accumulated travel, not per event: the tail
 * of a trackpad fling and 1px layout settles from in-view animations used to flip "hidden" back and forth.
 */
export function useHideOnScroll(menuOpen: boolean) {
  const { scrollY } = useScroll();
  const [floating, setFloating] = useState(false);
  const [hidden, setHidden] = useState(false);
  const travel = useRef({ anchor: 0, dir: 0 });

  useMotionValueEvent(scrollY, "change", (y) => {
    setFloating(y > FLOAT_AT_PX);
    const t = travel.current;
    const prev = scrollY.getPrevious() ?? y;
    const dir = Math.sign(y - prev);
    if (dir !== 0 && dir !== t.dir) {
      t.dir = dir;
      t.anchor = prev;
    }
    if (y < SHOW_ALWAYS_PX) setHidden(false);
    else if (t.dir > 0 && y - t.anchor > HIDE_AFTER_PX && !menuOpen) setHidden(true);
    else if (t.dir < 0 && t.anchor - y > SHOW_AFTER_PX) setHidden(false);
  });

  return { floating, hidden };
}

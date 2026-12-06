"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { EASE_OUT } from "@/components/ui/motion";

/** A question with 2–3 answers, as a segmented control; a pill slides to the chosen answer. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; l: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="stack-12">
      <p className="u-fw-700" id={id}>
        {label}
      </p>
      <div className="choice" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}>
            {value === o.v && (
              <motion.span
                layoutId={`choice-${id}`}
                className="choice-pill"
                transition={{ duration: 0.32, ease: EASE_OUT }}
              />
            )}
            <span className="u-pos-relative">{o.l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

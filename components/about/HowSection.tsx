import { STEPS } from "@/lib/content/about";
import { Sec } from "./Sec";

/** How it works, in 3 steps. */
export function HowSection() {
  return (
    <Sec id="ab-how" title="How it works, in 3 steps">
      <ol className="ab-steps">
        {STEPS.map((s) => (
          <li key={s.n} className="card card-pad">
            <span className="ab-n">{s.n}</span>
            <h3 className="h4">{s.t}</h3>
            <p className="muted">{s.d}</p>
          </li>
        ))}
      </ol>
    </Sec>
  );
}

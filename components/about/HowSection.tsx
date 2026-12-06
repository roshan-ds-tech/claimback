import { getDict } from "@/lib/i18n/server";
import { Sec } from "./Sec";

/** How it works, in 3 steps. */
export async function HowSection() {
  const { d } = await getDict();
  const t = d.pageCopy;
  const { STEPS } = d.aboutContent;

  return (
    <Sec id="ab-how" title={t.howItWorksIn3Steps}>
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

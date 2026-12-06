import { Ic, P } from "@/components/ui/Icons";
import { FEATURES } from "@/lib/content/about";
import { Sec } from "./Sec";

/** What families get. */
export function FeaturesSection() {
  return (
    <Sec id="ab-feat" title="What families get">
      <ul className="ab-feats">
        {FEATURES.map(([t, d]) => (
          <li key={t}>
            <Ic d={P.check} />
            <div>
              <b>{t}.</b> <span className="muted">{d}</span>
            </div>
          </li>
        ))}
      </ul>
    </Sec>
  );
}

import { getDict } from "@/lib/i18n/server";
import { Ic, P } from "@/components/ui/Icons";
import { Sec } from "./Sec";

/** What families get. */
export async function FeaturesSection() {
  const { d } = await getDict();
  const t = d.pageCopy;
  const { FEATURES } = d.aboutContent;

  return (
    <Sec id="ab-feat" title={t.whatFamiliesGet}>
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

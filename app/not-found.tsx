import { getDict } from "@/lib/i18n/server";
import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";

/** Friendly 404: a way forward instead of a dead end. */
export default async function NotFound() {
  const { d } = await getDict();
  const t = d.pageCopy;

  return (
    <div className="wrap nf">
      <p className="eyebrow">{t.pageNotFound}</p>
      <h1 className="h2">{t.thisPageDoesnTExistButYour}</h1>
      <p className="lead">{t.theLinkMayBeOldOrMistyped}</p>
      <div className="row u-gap-12">
        <Link className="btn btn-primary" href="/check">
          {" "}
          {t.checkMyClaim} <Ic d={P.arrow} />
        </Link>
        <Link className="btn btn-secondary" href="/">
          {" "}
          {t.goToTheHomePage}{" "}
        </Link>
      </div>
    </div>
  );
}

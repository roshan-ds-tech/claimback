import { getDict } from "@/lib/i18n/server";

export default async function Loading() {
  const { d } = await getDict();
  const card = (
    <div className="card card-pad stack-16">
      <span className="skel" style={{ width: "60%", height: 34, borderRadius: 99 }} />
      <span className="skel" style={{ width: "90%", height: 22 }} />
      <span className="skel" style={{ width: "70%", height: 16 }} />
      <span className="skel" style={{ width: "100%", height: 52 }} />
    </div>
  );
  return (
    <div className="wrap plain-cards" style={{ paddingTop: 64, paddingBottom: 120 }}>
      <div className="stack-12" style={{ marginBottom: 40 }}>
        <p className="eyebrow">{d.cases.eyebrow}</p>
        <h1 className="h2">{d.cases.h1}</h1>
      </div>
      <div className="grid-3" aria-busy="true" aria-label={d.cases.loading}>{card}{card}{card}</div>
    </div>
  );
}

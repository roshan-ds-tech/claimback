"use client";
import { IRDAI_EMAIL, OMBUDSMAN_OFFICES, type Recipient } from "@/lib/appeal/complaints";
import { useI18n } from "@/lib/i18n/client";
import type { CaseView, Level } from "@/lib/types";

/** Step 1: where the complaint goes (insurer, IRDAI, Ombudsman office). Levels that aren't open yet say why. */
export function LevelStep({
  view,
  level,
  onLevel,
  office,
  onOffice,
  ombudsmanAvailable,
  recipient,
}: {
  view: CaseView;
  level: Level;
  onLevel: (l: Level) => void;
  office: string;
  onOffice: (o: string) => void;
  ombudsmanAvailable: boolean;
  recipient: Recipient | { error: string };
}) {
  const { d } = useI18n();
  const t = d.result.file;
  const levels: { id: Level; ok: boolean; why?: string }[] = [
    { id: "company", ok: Boolean(view.grievance_email), why: t.noInsurerEmail },
    { id: "bima_bharosa", ok: true },
    { id: "ombudsman", ok: ombudsmanAvailable, why: t.notYet },
  ];

  return (
    <fieldset className="stack-12">
      <legend className="fc-label">{t.to}</legend>
      {levels.map((lv) => (
        <label key={lv.id} className={`fc-opt ${level === lv.id ? "on" : ""} ${lv.ok ? "" : "off"}`}>
          <input
            type="radio"
            name="fc-level"
            value={lv.id}
            checked={level === lv.id}
            disabled={!lv.ok}
            onChange={() => onLevel(lv.id)}
          />
          <span className="stack-4">
            <b>{t.levels[lv.id].t}</b>
            <span className="small muted">{lv.ok ? t.levels[lv.id].d : lv.why}</span>
            {lv.ok && lv.id === "company" && view.grievance_email && (
              <span className="fc-addr">
                <span className="fc-email">{view.grievance_email}</span>{" "}
                <span className="fc-from">· {t.fromLetter}</span>
              </span>
            )}
            {lv.id === "bima_bharosa" && (
              <span className="fc-addr">
                <span className="fc-email">{IRDAI_EMAIL}</span>
              </span>
            )}
          </span>
        </label>
      ))}
      {level === "ombudsman" && (
        <div className="field">
          <label htmlFor="fc-office">{t.office}</label>
          <select id="fc-office" className="input" value={office} onChange={(e) => onOffice(e.target.value)}>
            <option value="">{t.officePick}</option>
            {OMBUDSMAN_OFFICES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.city} · {o.covers}
              </option>
            ))}
          </select>
          <p className="help">{t.officeHelp}</p>
        </div>
      )}
      {!("error" in recipient) && recipient.demo && <p className="fc-note">{t.demoNote}</p>}
    </fieldset>
  );
}

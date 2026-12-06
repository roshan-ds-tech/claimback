"use client";
import { fmt } from "@/lib/i18n/dict";
import { label } from "@/lib/i18n/admin";

import { useI18n } from "@/lib/i18n/client";
import type { healthReport } from "@/lib/infra/health";
import { Card } from "../Card";

export type Health = Awaited<ReturnType<typeof healthReport>> | null;

/** Live health: dependencies, services and their circuit breakers, caches and this server instance. */
export function SystemCard({ health, samples }: { health: Health; samples: number | undefined }) {
  const { d } = useI18n();
  const t = d.pageCopy;

  const checks: Record<string, string> = health?.checks ?? {};
  return (
    <Card
      id="system"
      title={t.system}
      sub={health ? fmt(t.adminEngine, { version: health.engine, instance: health.instance }) : t.adminHealthMissing}
      i={11}
    >
      <div className="adm-sys">
        <div>
          <p className="adm-k">{t.dependencies}</p>
          <ul className="adm-checks">
            {Object.entries(checks).map(([name, st]) => (
              <li key={name}>
                <i className={`dot ${st}`} />
                <span>{name}</span>
                <b>{label(d.adminLabels.status, st)}</b>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="adm-k">{t.servicesAmpCircuitBreakers}</p>
          <ul className="adm-checks">
            {(health?.services ?? []).map((s) => (
              <li key={s.name}>
                <i className={`dot ${s.circuit === "open" ? "fail" : s.circuit === "half_open" ? "off" : "ok"}`} />
                <span>
                  {s.name} <small className="muted">{s.host}</small>
                </span>
                <b>{label(d.adminLabels.status, s.circuit ?? "—")}</b>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="adm-k">{t.thisInstance}</p>
          <ul className="adm-checks">
            <li>
              <i className="dot ok" />
              <span>{t.uptime}</span>
              <b>{health ? fmt(t.adminMinutes, { n: Math.round(health.uptimeS / 60) }) : "—"}</b>
            </li>
            {Object.entries(health?.caches ?? {}).map(([name, c]) => (
              <li key={name}>
                <i className="dot ok" />
                <span>
                  {t.cache} {name}
                </span>
                <b>
                  {c.hits}/{c.hits + c.misses} {t.hits}{" "}
                </b>
              </li>
            ))}
            <li>
              <i className={`dot ${health?.email === "off" ? "off" : "ok"}`} />
              <span>{t.complaintEmail}</span>
              <b>{health?.email ?? "—"}</b>
            </li>
            <li>
              <i className="dot ok" />
              <span>{t.sampleCases}</span>
              <b>{samples ?? "—"}</b>
            </li>
          </ul>
        </div>
      </div>
    </Card>
  );
}

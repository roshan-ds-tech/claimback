"use client";
import type { healthReport } from "@/lib/infra/health";
import { Card } from "../Card";

export type Health = Awaited<ReturnType<typeof healthReport>> | null;

/** Live health: dependencies, services and their circuit breakers, caches and this server instance. */
export function SystemCard({ health, samples }: { health: Health; samples: number | undefined }) {
  const checks: Record<string, string> = health?.checks ?? {};
  return (
    <Card
      id="system"
      title="System"
      sub={health ? `Engine ${health.engine} · served by ${health.instance}` : "Health report unavailable"}
      i={11}
    >
      <div className="adm-sys">
        <div>
          <p className="adm-k">Dependencies</p>
          <ul className="adm-checks">
            {Object.entries(checks).map(([name, st]) => (
              <li key={name}>
                <i className={`dot ${st}`} />
                <span>{name}</span>
                <b>{st}</b>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="adm-k">Services &amp; circuit breakers</p>
          <ul className="adm-checks">
            {(health?.services ?? []).map((s) => (
              <li key={s.name}>
                <i className={`dot ${s.circuit === "open" ? "fail" : s.circuit === "half_open" ? "off" : "ok"}`} />
                <span>
                  {s.name} <small className="muted">{s.host}</small>
                </span>
                <b>{s.circuit ?? "—"}</b>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="adm-k">This instance</p>
          <ul className="adm-checks">
            <li>
              <i className="dot ok" />
              <span>Uptime</span>
              <b>{health ? `${Math.round(health.uptimeS / 60)} min` : "—"}</b>
            </li>
            {Object.entries(health?.caches ?? {}).map(([name, c]) => (
              <li key={name}>
                <i className="dot ok" />
                <span>cache · {name}</span>
                <b>
                  {c.hits}/{c.hits + c.misses} hits
                </b>
              </li>
            ))}
            <li>
              <i className={`dot ${health?.email === "off" ? "off" : "ok"}`} />
              <span>Complaint email</span>
              <b>{health?.email ?? "—"}</b>
            </li>
            <li>
              <i className="dot ok" />
              <span>Sample cases</span>
              <b>{samples ?? "—"}</b>
            </li>
          </ul>
        </div>
      </div>
    </Card>
  );
}

"use client";

import { useI18n } from "@/lib/i18n/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ic, P } from "../ui/Icons";
import { LogoMark } from "../ui/LogoMark";

export function LoginForm({ enabled }: { enabled: boolean }) {
  const { d } = useI18n();
  const t = d.pageCopy;

  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (res?.ok) return router.replace("/admin");
    setBusy(false);
    setError(res?.status === 429 ? t.loginTooMany : res?.status === 401 ? t.loginWrong : t.loginFailed);
  };

  return (
    <div className="adm-login">
      <div className="adm-login-card">
        <div className="adm-brand">
          <LogoMark size={28} />
          <span>
            {t.claimback} <em>{t.admin2}</em>
          </span>
        </div>
        <h1>{t.signIn}</h1>
        <p className="muted">{t.forTheClaimBackTeamShowsUsageAnd}</p>
        {enabled ? (
          <form onSubmit={submit} className="adm-form" noValidate>
            <label htmlFor="adm-pw">{t.adminPassword}</label>
            <div className="adm-input">
              <Ic d={P.lock} />
              <input
                id="adm-pw"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "adm-err" : undefined}
                autoFocus
              />
              <button
                type="button"
                className="adm-reveal"
                onClick={() => setShow(!show)}
                aria-label={show ? t.passwordHide : t.passwordShow}
              >
                <Ic d={P.eyeOff} />
              </button>
            </div>
            {error && (
              <p id="adm-err" className="adm-err" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="adm-submit" disabled={busy || !password}>
              {busy ? t.loginBusy : t.signIn}
            </button>
          </form>
        ) : (
          <p className="adm-alert" role="status">
            <Ic d={P.alert} />
            <span>{t.adminIsTurnedOffSetADMINPASSWORD}</span>
          </p>
        )}
        <Link href="/" className="adm-back">
          {t.backToClaimBack}{" "}
        </Link>
      </div>
    </div>
  );
}

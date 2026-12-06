"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ic, P } from "../ui/Icons";
import { LogoMark } from "../ui/LogoMark";

export function LoginForm({ enabled }: { enabled: boolean }) {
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
    setError(
      res?.status === 429
        ? "Too many attempts. Wait a minute and try again."
        : res?.status === 401
          ? "That password isn’t right."
          : "Couldn’t sign in. Try again.",
    );
  };

  return (
    <div className="adm-login">
      <div className="adm-login-card">
        <div className="adm-brand">
          <LogoMark size={28} />
          <span>
            ClaimBack <em>/ Admin</em>
          </span>
        </div>
        <h1>Sign in</h1>
        <p className="muted">For the ClaimBack team. Shows usage and system health, never personal data.</p>
        {enabled ? (
          <form onSubmit={submit} className="adm-form" noValidate>
            <label htmlFor="adm-pw">Admin password</label>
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
                aria-label={show ? "Hide password" : "Show password"}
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
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : (
          <p className="adm-alert" role="status">
            <Ic d={P.alert} />
            <span>Admin is turned off. Set ADMIN_PASSWORD (12+ characters) in the server environment.</span>
          </p>
        )}
        <Link href="/" className="adm-back">
          ← Back to ClaimBack
        </Link>
      </div>
    </div>
  );
}

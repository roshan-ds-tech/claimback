"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Ic, P } from "../ui/icons";
import { LogoMark } from "../ui/logomark";

export function LoginForm({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }).catch(() => null);
    if (res?.ok) return router.replace("/admin");
    setBusy(false);
    setError(res?.status === 429 ? "Too many attempts. Wait a minute and try again." : res?.status === 401 ? "That password isn’t right." : "Couldn’t sign in. Try again.");
  };

  return (
    <div className="adm-login">
      <motion.div
        className="adm-login-card"
        initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="adm-brand">
          <LogoMark size={40} />
          <span>
            ClaimBack <em>Admin</em>
          </span>
        </div>
        <h1>Sign in</h1>
        <p className="muted">Usage, outcomes and system health. No personal data is shown.</p>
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
              <button type="button" className="adm-reveal" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                <Ic d={P.eyeOff} />
              </button>
            </div>
            {error && (
              <p id="adm-err" className="adm-err" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy || !password}>
              {busy ? "Signing in…" : "Sign in"}
              {!busy && <Ic d={P.arrow} />}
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
      </motion.div>
    </div>
  );
}

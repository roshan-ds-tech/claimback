"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import { ensureAnonSession, supabaseBrowser } from "@/lib/supabase/browser";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * "Save with email" (DESIGN §3, P2). Links this device's anonymous session to an email via a confirmation link,
 * or sends a magic link to open saved cases on another phone. No password ever.
 */
export function SaveEmail() {
  const { d } = useI18n();
  const t = d.cases.save;
  const router = useRouter();
  const params = useSearchParams();
  const identity = useRef<string | null>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "bad" | "fail">("idle");
  const [saved, setSaved] = useState<string | null>(null);
  const [signOutFirst, setSignOutFirst] = useState(false);

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    let active = true;
    const update = (
      user: { id: string; is_anonymous?: boolean; email?: string; email_confirmed_at?: string } | null,
    ) => {
      if (!active) return;
      const address = user && !user.is_anonymous && user.email_confirmed_at ? (user.email ?? null) : null;
      setSaved(address);
      if (address) setEmail(address);
      const changed = identity.current !== null && identity.current !== (user?.id ?? "signed-out");
      identity.current = user?.id ?? "signed-out";
      if (changed) router.refresh();
    };
    void sb.auth.getUser().then(({ data }) => update(data.user));
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, session) => update(session?.user ?? null));
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const save = async (mode: "link" | "open") => {
    if (state === "busy") return;
    if (!EMAIL.test(email.trim())) return setState("bad");
    const sb = supabaseBrowser();
    if (!sb) return setState("fail");
    setState("busy");
    setSignOutFirst(false);
    try {
      if (!(await ensureAnonSession())) throw new Error("no_session");
      const response = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), mode }),
      });
      if (!response.ok) {
        setSignOutFirst(response.status === 409);
        throw new Error("email_failed");
      }
      setState("sent");
    } catch {
      setState("fail");
    }
  };
  const signOut = async () => {
    if (state === "busy") return;
    setState("busy");
    const sb = supabaseBrowser();
    if (!sb) return setState("fail");
    const { error } = await sb.auth.signOut({ scope: "local" });
    if (error) return setState("fail");
    setEmail("");
    setState("idle");
    router.replace("/cases");
    router.refresh();
  };

  return (
    <div className="card save-email u-p-22px_24px u-d-flex u-flexdir-column u-gap-14">
      {saved && (
        <p className="small row u-gap-8">
          <Ic d={P.check} className="ic ic-sm" />
          {fmt(t.saved, { email: saved })}
        </p>
      )}
      {params.get("auth") === "failed" && (
        <p role="alert" className="error-text">
          {d.auth.errorBody}
        </p>
      )}
      {params.get("auth") === "transfer_failed" && (
        <p role="alert" className="error-text">
          {d.auth.transferFailed}
        </p>
      )}
      {saved && params.get("auth") === "success" && <p role="status">{d.auth.success}</p>}
      <p className="small muted">{saved ? d.auth.accountNote : d.auth.deviceNote}</p>
      <div className="stack-8">
        <p className="u-fw-700">{t.saveH}</p>
        <p className="small muted">{t.saveBody}</p>
      </div>
      {state === "sent" ? (
        <p className="small row u-gap-8 u-fw-700" role="status">
          <Ic d={P.mail} className="ic ic-sm" />
          {t.sent}
          <span>{d.auth.sentDetail}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState("idle")}>
            {t.retry}
          </button>
        </p>
      ) : (
        <form
          className="row u-gap-10 u-items-flex-end"
          onSubmit={(e) => {
            e.preventDefault();
            save(saved ? "open" : "link");
          }}
          noValidate
        >
          <div className="field u-flex-1_1_240px">
            <label htmlFor="save-email">{t.emailLabel}</label>
            <input
              id="save-email"
              className="input"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={t.savePh}
              value={email}
              readOnly={Boolean(saved)}
              disabled={state === "busy"}
              onChange={(e) => {
                setEmail(e.target.value);
                setState("idle");
              }}
              aria-invalid={state === "bad" || undefined}
              aria-describedby={state === "bad" || state === "fail" ? "save-err" : undefined}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={state === "busy"} aria-busy={state === "busy"}>
            {saved ? t.openBtn : t.saveBtn}
            <Ic d={P.arrow} />
          </button>
          {!saved && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={state === "busy"}
              onClick={() => save("open")}
            >
              {t.openBtn}
            </button>
          )}
        </form>
      )}
      {(state === "bad" || state === "fail") && (
        <p className="error-text" id="save-err" role="alert">
          <Ic d={P.alert} className="ic ic-sm" />
          {state === "bad" ? t.bad : signOutFirst ? d.auth.signOutFirst : t.fail}
        </p>
      )}
      {saved && (
        <button type="button" className="btn btn-ghost btn-sm" disabled={state === "busy"} onClick={signOut}>
          {d.auth.signOut}
        </button>
      )}
    </div>
  );
}

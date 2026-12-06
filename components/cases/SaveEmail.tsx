"use client";
import { useEffect, useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import { supabaseBrowser } from "@/lib/supabase/browser";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * "Save with email" (DESIGN §3, P2). Links this device's anonymous session to an email via a confirmation link,
 * or sends a magic link to open saved cases on another phone. No password ever.
 */
export function SaveEmail() {
  const { d } = useI18n();
  const t = d.cases.save;
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "bad" | "fail">("idle");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await supabaseBrowser()?.auth.getUser();
      const user = res?.data.user;
      if (user && !user.is_anonymous && user.email) setSaved(user.email);
    })();
  }, []);

  const redirect = () => `${location.origin}/auth/callback?next=/cases`;
  const save = async (mode: "link" | "open") => {
    if (!EMAIL.test(email.trim())) return setState("bad");
    const sb = supabaseBrowser();
    if (!sb) return setState("fail");
    setState("busy");
    const { error } =
      mode === "link"
        ? await sb.auth.updateUser({ email: email.trim() }, { emailRedirectTo: redirect() })
        : await sb.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: redirect(), shouldCreateUser: false },
          });
    setState(error ? "fail" : "sent");
  };

  if (saved)
    return (
      <p className="small row u-gap-8">
        <Ic d={P.check} className="ic ic-sm" />
        {fmt(t.saved, { email: saved })}
      </p>
    );

  return (
    <div className="card save-email u-p-22px_24px u-d-flex u-flexdir-column u-gap-14">
      <div className="stack-8">
        <p className="u-fw-700">{t.saveH}</p>
        <p className="small muted">{t.saveBody}</p>
      </div>
      {state === "sent" ? (
        <p className="small row u-gap-8 u-fw-700" role="status">
          <Ic d={P.mail} className="ic ic-sm" />
          {t.sent}
        </p>
      ) : (
        <form
          className="row u-gap-10 u-items-flex-end"
          onSubmit={(e) => {
            e.preventDefault();
            save("link");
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
              onChange={(e) => {
                setEmail(e.target.value);
                setState("idle");
              }}
              aria-invalid={state === "bad" || undefined}
              aria-describedby={state === "bad" || state === "fail" ? "save-err" : undefined}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={state === "busy"} aria-busy={state === "busy"}>
            {t.saveBtn}
            <Ic d={P.arrow} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={state === "busy"}
            onClick={() => save("open")}
          >
            {t.openBtn}
          </button>
        </form>
      )}
      {(state === "bad" || state === "fail") && (
        <p className="error-text" id="save-err" role="alert">
          <Ic d={P.alert} className="ic ic-sm" />
          {state === "bad" ? t.bad : t.fail}
        </p>
      )}
    </div>
  );
}

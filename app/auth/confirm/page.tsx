import type { Metadata } from "next";
import Link from "next/link";
import { getDict } from "@/lib/i18n/server";
import { emailAction, validHandoff } from "@/lib/supabase/email-flow";

export const metadata: Metadata = {
  title: "ClaimBack · Sign in",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
/** A GET never consumes a token: email scanners cannot sign the user in. */
export default async function ConfirmEmail({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { d } = await getDict();
  const t = d.auth;
  const type = emailAction(params.type);
  const token =
    typeof params.token_hash === "string" && /^[a-f0-9]{40,128}$/i.test(params.token_hash) ? params.token_hash : null;
  const valid = type && token;
  return (
    <div className="wrap u-pt-64 u-pb-120">
      <div className="card auth-card u-p-22px_24px stack-16">
        <p className="eyebrow">ClaimBack</p>
        <h1 className="h2">{valid ? t.confirmH : t.errorH}</h1>
        <p className="muted">{valid ? t.confirmBody : t.errorBody}</p>
        {valid ? (
          <form action="/auth/callback" method="post">
            <input type="hidden" name="token_hash" value={token} />
            <input type="hidden" name="type" value={type} />
            {validHandoff(params.handoff) && <input type="hidden" name="handoff" value={params.handoff} />}
            <button className="btn btn-primary" type="submit">
              {t.confirmBtn}
            </button>
          </form>
        ) : (
          <Link href="/cases" className="btn btn-primary">
            {t.retry}
          </Link>
        )}
        <p className="small muted">{t.private}</p>
      </div>
    </div>
  );
}

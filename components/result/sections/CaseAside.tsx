"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/layout/Providers";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { LINKS } from "@/lib/content/links";
import type { CaseView } from "@/lib/types";

/** Side column: the case file (insurer, patient, claim, files deleted), save / delete, and free legal help. */
export function CaseAside({ view }: { view: CaseView }) {
  const { d } = useI18n();
  const r = d.result;
  const toast = useToast();
  const router = useRouter();

  const del = async () => {
    if (!window.confirm(r.deleteConfirm)) return;
    const res = await fetch(`/api/cases/${view.id}`, { method: "DELETE" });
    if (!res.ok) return toast(r.toast.fail);
    toast(r.toast.deleted);
    router.push("/cases");
  };
  const rows: [string, string | null][] = [
    [r.insurer, view.insurer],
    [r.patient, view.patient],
    [r.claimNo, view.claim_number],
    [r.treatment, view.treatment],
  ];

  return (
    <aside className="rv-aside" aria-label={r.summary}>
      <div className="rv-file">
        <p className="mono rv-kicker rv-aside-kicker">{r.summary}</p>
        <dl>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v ?? "—"}</dd>
            </div>
          ))}
        </dl>
        <div className="stack-8">
          <p className="label muted">{r.files}</p>
          <ul className="rv-files">
            {view.files.map((f) => (
              <li key={f}>
                <Ic d={P.file} className="ic ic-sm" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <p className="label row rv-deleted">
            <Ic d={P.check} className="ic ic-sm" />
            {r.deleted}
          </p>
        </div>
        {!view.is_sample && (
          <div className="stack-8">
            <Link className="btn btn-secondary btn-sm btn-block" href="/cases">
              {r.save}
            </Link>
            <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={del}>
              <Ic d={P.trash} className="ic ic-sm" />
              {r.delete}
            </button>
          </div>
        )}
      </div>
      <a className="rv-help" href={LINKS.nalsa.href} target="_blank" rel="noopener noreferrer">
        <Ic d={P.phone} className="ic ic-sm" />
        <span>
          <b>{r.help}</b> {r.helpBody}
        </span>
      </a>
    </aside>
  );
}

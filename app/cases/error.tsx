"use client";
import { useI18n } from "@/lib/i18n/client";
export default function CasesError({ reset }: { reset: () => void }) {
  const { d } = useI18n();
  return (
    <div className="wrap u-pt-64 u-pb-120 stack-16">
      <h1 className="h2">{d.auth.storageError}</h1>
      <button className="btn btn-primary" onClick={reset}>
        {d.auth.tryAgain}
      </button>
    </div>
  );
}

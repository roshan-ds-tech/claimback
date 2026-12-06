"use client";
import { useRef } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { sizeLabel } from "@/lib/view/check-flow";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { DocKind } from "@/lib/types";
import type { Slot } from "./useUploadSlots";

/** One document slot: choose a file or take a photo, upload progress, ready, or what's wrong with it. */
export function UploadSlot({
  kind,
  index,
  slot,
  enabled,
  busy,
  onPick,
  onRemove,
}: {
  kind: DocKind;
  index: number;
  slot: Slot;
  enabled: boolean;
  busy: boolean;
  onPick: (f: File | undefined) => void;
  onRemove: () => void;
}) {
  const { d } = useI18n();
  const c = d.check;
  const m = c.slots[index];
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const errId = `slot-err-${kind}`;
  const s = slot;
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onPick(e.target.files?.[0]);
    e.target.value = "";
  };

  return (
    <div className={`slot ${s.st === "done" ? "done" : ""} ${s.st === "err" ? "err" : ""}`}>
      <span className={s.st === "done" ? "ic-box yellow" : "ic-box"}>
        {s.st === "done" ? (
          <Ic d={P.check} className="ic ic-lg" />
        ) : (
          <Ic d={P.file + "M10 9H8M16 13H8M16 17H8"} className="ic ic-lg" />
        )}
      </span>
      <div className="stack-8 cf-slot-body">
        <div className="row u-gap-10">
          <p className="cf-slot-title">{m.title}</p>
          <span className={index === 0 ? "chip chip-yellow" : "chip"}>{m.tag}</span>
        </div>
        {s.st === "empty" && <p className="small muted">{m.help}</p>}
        {s.st === "up" && s.file && (
          <div className="stack-8">
            <div className="row-between small">
              <span className="cf-fname">{s.file.name}</span>
              <span className="muted">{s.pct}%</span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={s.pct}
              aria-label={c.uploading}
            >
              <span style={{ width: `${s.pct}%` }} />
            </div>
          </div>
        )}
        {s.st === "done" && s.file && (
          <p className="small muted break-any">
            {s.file.name} · {sizeLabel(s.file.size)} · {c.ready}
          </p>
        )}
        {s.st === "err" && (
          <p className="error-text" id={errId}>
            <Ic d={P.alert} className="ic ic-sm" />
            {s.msg ?? c.slotError}
          </p>
        )}
      </div>
      <div className="row u-gap-8 cf-slot-actions">
        <input
          ref={input}
          id={`file-${kind}`}
          type="file"
          className="sr"
          accept="application/pdf,image/*"
          aria-label={fmt(c.chooseFor, { title: m.title })}
          aria-describedby={s.st === "err" ? errId : undefined}
          aria-invalid={s.st === "err" || undefined}
          tabIndex={-1}
          onChange={onChange}
        />
        <input
          ref={camera}
          type="file"
          className="sr"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          aria-hidden="true"
          onChange={onChange}
        />
        {(s.st === "empty" || s.st === "err") && (
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!enabled}
              onClick={() => input.current?.click()}
              aria-label={fmt(c.chooseFor, { title: m.title })}
            >
              <Ic d={P.upload} className="ic ic-sm" />
              {c.choose}
            </button>
            <button
              type="button"
              className="icon-btn show-sm"
              disabled={!enabled}
              onClick={() => camera.current?.click()}
              aria-label={fmt(c.camera, { title: m.title })}
            >
              <Ic d={P.camera} />
            </button>
          </>
        )}
        {s.st === "done" && !busy && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRemove}
            aria-label={fmt(c.removeFor, { title: m.title })}
          >
            {c.remove}
          </button>
        )}
      </div>
    </div>
  );
}

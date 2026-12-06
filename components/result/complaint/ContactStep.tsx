"use client";
import { validEmail } from "@/lib/appeal/complaints";
import type { Contact } from "@/lib/view/complaint-form";
import { useI18n } from "@/lib/i18n/client";
import type { Level } from "@/lib/types";

/** Step 2: who the complaint is from, so the office can reply. A postal address only for the Ombudsman. */
export function ContactStep({
  contact,
  onChange,
  level,
}: {
  contact: Contact;
  onChange: (patch: Partial<Contact>) => void;
  level: Level;
}) {
  const { d } = useI18n();
  const t = d.result.file;
  const { name, email, phone, address } = contact;

  return (
    <div className="stack-16">
      <div className="field">
        <label htmlFor="fc-name">{t.name}</label>
        <input
          id="fc-name"
          className="input"
          autoComplete="name"
          value={name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <p className="help">{t.nameHelp}</p>
      </div>
      <div className="field">
        <label htmlFor="fc-email">{t.email}</label>
        <input
          id="fc-email"
          className="input"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => onChange({ email: e.target.value })}
          aria-invalid={email.length > 3 && !validEmail(email)}
        />
        <p className="help">{t.emailHelp}</p>
      </div>
      <div className="field">
        <label htmlFor="fc-phone">
          {t.phone} <span className="muted">{d.check.optional}</span>
        </label>
        <input
          id="fc-phone"
          className="input"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => onChange({ phone: e.target.value })}
        />
      </div>
      {level === "ombudsman" && (
        <div className="field">
          <label htmlFor="fc-address">{t.address}</label>
          <textarea
            id="fc-address"
            className="input fc-address"
            autoComplete="street-address"
            rows={3}
            value={address}
            onChange={(e) => onChange({ address: e.target.value })}
          />
          <p className="help">{t.addressHelp}</p>
        </div>
      )}
    </div>
  );
}

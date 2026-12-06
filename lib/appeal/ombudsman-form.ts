import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { OMBUDSMAN_OFFICES } from "./complaints";
import { fmtDate, inr } from "@/lib/format";
import { latinSafe } from "./pdf";
import type { CaseView } from "@/lib/types";

export type Complainant = { name: string; email: string; phone?: string | null; address: string };

/**
 * A complaint to the Insurance Ombudsman, laid out like the complaint form in the Insurance Ombudsman Rules, 2017
 * (Rule 14), filled in from the case and the family's details, with the usual declarations.
 * The latest official form is on cioins.co.in; this one carries the same information.
 */
export async function ombudsmanFormPdf(
  v: CaseView,
  who: Complainant,
  officeId: string | null,
  sentToCompanyOn: string | null,
): Promise<Uint8Array> {
  const office = OMBUDSMAN_OFFICES.find((o) => o.id === officeId);
  const doc = await PDFDocument.create();
  doc.setTitle("Complaint to the Insurance Ombudsman");
  doc.setCreator("ClaimBack");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28,
    H = 841.89,
    m = 50,
    maxW = W - m * 2;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - m;
  const ink = rgb(0.08, 0.08, 0.08),
    grey = rgb(0.42, 0.42, 0.44),
    line = rgb(0.82, 0.82, 0.8);

  const ensure = (h: number) => {
    if (y - h < m + 20) {
      page = doc.addPage([W, H]);
      y = H - m;
    }
  };
  const wrap = (text: string, f: PDFFont, size: number, width: number) => {
    const out: string[] = [];
    for (const para of latinSafe(text).split("\n")) {
      let cur = "";
      for (const w of para.split(" ")) {
        const t = cur ? `${cur} ${w}` : w;
        if (f.widthOfTextAtSize(t, size) > width && cur) {
          out.push(cur);
          cur = w;
        } else cur = t;
      }
      out.push(cur);
    }
    return out;
  };
  const text = (
    s: string,
    o: { f?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; x?: number; width?: number; gap?: number } = {},
  ) => {
    const f = o.f ?? font,
      size = o.size ?? 10.5,
      lh = size * 1.45;
    for (const l of wrap(s, f, size, o.width ?? maxW)) {
      ensure(lh);
      page.drawText(l, { x: o.x ?? m, y, size, font: f, color: o.color ?? ink });
      y -= lh;
    }
    y -= o.gap ?? 0;
  };
  const row = (n: string, label: string, value: string) => {
    const labelW = 190;
    const lines = wrap(value || "-", font, 10.5, maxW - labelW - 24);
    const h = Math.max(1, lines.length) * 15 + 8;
    ensure(h);
    page.drawLine({ start: { x: m, y: y + 11 }, end: { x: W - m, y: y + 11 }, thickness: 0.5, color: line });
    page.drawText(n, { x: m, y, size: 10, font: bold, color: grey });
    for (const [i, l] of wrap(label, bold, 10, labelW - 6).entries())
      page.drawText(l, { x: m + 24, y: y - i * 14, size: 10, font: bold, color: ink });
    lines.forEach((l, i) => page.drawText(l, { x: m + 24 + labelW, y: y - i * 15, size: 10.5, font, color: ink }));
    y -= h;
  };

  const today = fmtDate(new Date().toISOString().slice(0, 10));
  text("COMPLAINT TO THE INSURANCE OMBUDSMAN", { f: bold, size: 15, gap: 2 });
  text("Under Rule 14 of the Insurance Ombudsman Rules, 2017", { size: 10, color: grey, gap: 10 });
  text(`To: The Insurance Ombudsman${office ? `, ${office.city}` : ""}`, { f: bold });
  if (office)
    text(`Office covering: ${office.covers}. Email: bimalokpal.${office.id}@cioins.co.in`, { size: 9.5, color: grey });
  text(`Date: ${today}`, { size: 10, color: grey, gap: 12 });

  // The findings speak to the family ("your policy"); the complaint is in the complainant's own voice.
  const firstPerson = (s: string) =>
    s
      .replace(/\bYour\b/g, "My")
      .replace(/\byour\b/g, "my")
      .replace(/\bYou\b/g, "I")
      .replace(/\byou\b/g, "I");
  const reasons = v.findings
    .filter((f) => f.strength !== "valid")
    .map((f, i) => `${i + 1}. ${firstPerson(f.title)}. ${firstPerson(f.explanation)}`)
    .join("\n");
  row("1", "Name of the complainant", who.name);
  row("2", "Full postal address", who.address);
  row("3", "Phone and email", [who.phone, who.email].filter(Boolean).join(" · "));
  row("4", "Name of the insured person", v.patient ?? who.name);
  row("5", "Name of the insurer", v.insurer ?? "");
  row("6", "Policy number and type", `${v.policy_number ?? "-"} · Health insurance`);
  row("7", "Claim number", v.claim_number ?? "-");
  row("8", "Treatment / hospitalisation", v.treatment ?? "-");
  row(
    "9",
    "Nature of complaint",
    "Rejection or partial settlement of a health insurance claim (Rule 13(1)(b): any partial or total repudiation of claims)",
  );
  row("10", "Date of the insurer's decision", v.rejection_date ? fmtDate(v.rejection_date) : "-");
  row(
    "11",
    "Date of written complaint to the insurer",
    sentToCompanyOn ? fmtDate(sentToCompanyOn) : "Complaint made to the insurer's grievance officer (copy enclosed)",
  );
  row("12", "Amount claimed", v.claimed_amount != null ? inr(v.claimed_amount) : "-");
  row("13", "Amount paid by the insurer", v.approved_amount != null ? inr(v.approved_amount) : "-");
  row(
    "14",
    "Relief sought",
    v.disputed_amount != null
      ? `Payment of ${inr(v.disputed_amount)} with interest as per IRDAI regulations`
      : "Payment of the claim as per the policy, with interest",
  );
  row(
    "15",
    "Grounds of the complaint",
    reasons || "The rejection is not supported by the policy terms (details in the enclosed letter).",
  );

  y -= 8;
  text("Declaration", { f: bold, size: 12, gap: 4 });
  for (const d of [
    "I first complained in writing to the insurer, and either the insurer rejected the complaint, did not reply within 30 days, or I am not satisfied with its reply.",
    "The complaint is made within one year of the insurer's rejection or final reply.",
    "The same matter is not pending before, and has not been decided by, any court, consumer forum or arbitrator.",
    "The amount involved, including relief sought, is within the Ombudsman's limit of Rs 50 lakh.",
    "The facts stated above are true to the best of my knowledge.",
  ])
    text(`-  ${d}`, { size: 10, gap: 3 });

  y -= 10;
  text(
    "Documents enclosed: rejection/settlement letter, policy schedule and wording, discharge summary, hospital bill, copy of the complaint to the insurer and its reply (if any), ID proof.",
    { size: 10, gap: 18 },
  );
  text(`Signature: ______________________          Name: ${who.name}`, { gap: 2 });
  text(`Place: ________________          Date: ${today}`);

  doc
    .getPages()
    .forEach((pg, i, all) =>
      pg.drawText(
        `Prepared with ClaimBack from the complainant's documents · not legal advice · page ${i + 1} of ${all.length}`,
        { x: m, y: 24, size: 8, font, color: grey },
      ),
    );
  return doc.save();
}

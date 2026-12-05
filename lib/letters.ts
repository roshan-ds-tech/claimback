/**
 * Template letters. Used whenever Gemini is down or out of quota, so the result page never blocks.
 * Filled only from our engine's findings and the extracted facts.
 */
import { findingText } from "./copy";
import { fmtDate, inr } from "./format";
import type { DocKind, Finding, Lang, Level } from "./types";

export type LetterFacts = {
  insurer: string | null;
  grievance_email: string | null;
  policy_number: string | null;
  claim_number: string | null;
  patient: string | null;
  treatment: string | null;
  rejection_date: string | null;
  claimed_amount: number | null;
  approved_amount: number | null;
  sent_on?: string | null;
  files?: DocKind[];
};

const DOC_NAMES: Record<Lang, Record<Exclude<DocKind, "bill"> | "bills" | "id", string>> = {
  en: { letter: "Rejection letter", policy: "Policy schedule and wording", discharge: "Hospital discharge summary", bills: "Final hospital bill", id: "ID proof, with the Aadhaar number hidden" },
  kn: { letter: "ತಿರಸ್ಕಾರ ಪತ್ರ", policy: "ಪಾಲಿಸಿ ಶೆಡ್ಯೂಲ್ ಮತ್ತು ನಿಯಮಗಳು", discharge: "ಆಸ್ಪತ್ರೆ ಡಿಸ್ಚಾರ್ಜ್ ಸಾರಾಂಶ", bills: "ಆಸ್ಪತ್ರೆಯ ಅಂತಿಮ ಬಿಲ್", id: "ಗುರುತಿನ ಪುರಾವೆ (ಆಧಾರ್ ಸಂಖ್ಯೆ ಮರೆಮಾಡಿ)" },
  hi: { letter: "रिजेक्शन पत्र", policy: "पॉलिसी शेड्यूल और शर्तें", discharge: "अस्पताल डिस्चार्ज समरी", bills: "अस्पताल का अंतिम बिल", id: "पहचान पत्र (आधार नंबर छिपाकर)" },
};

export function attachments(lang: Lang, files: DocKind[] = ["letter"]): string[] {
  const n = DOC_NAMES[lang];
  const set = new Set<DocKind>(["letter", ...files]);
  return [...(["letter", "policy", "discharge"] as const).filter((d) => set.has(d)).map((d) => n[d]), n.bills, n.id];
}

const B = "[";
const E = "]";

const L = {
  en: {
    to: { company: "To the Grievance Officer,", bima_bharosa: "To IRDAI, Bima Bharosa (Grievance Cell),", ombudsman: "To the Insurance Ombudsman," },
    subj: {
      company: (c: string) => `Subject: Appeal against the decision on claim ${c}`,
      bima_bharosa: (c: string) => `Subject: Complaint about the decision on claim ${c}`,
      ombudsman: (c: string) => `Subject: Complaint against the insurer about claim ${c}`,
    },
    policy: "Policy number",
    dear: "Dear Sir or Madam,",
    full: (d: string, a: string, t: string) => `I am writing about your letter dated ${d}. It rejected my claim of ${a}${t ? ` for ${t}` : ""}.`,
    cut: (d: string, a: string, b: string) => `I am writing about your letter dated ${d}. It reduced my claim from ${a} to ${b}.`,
    prior: (s: string) => `I appealed to the insurer on ${s}. The issue is still not resolved.`,
    why: "My reasons:",
    ask: { strong: "Please review this decision and settle the claim in full.", worth: "Please review this decision. Please share the exact clause and a line-by-line calculation, and pay any amount wrongly cut.", valid: "Please review this decision once more and explain it to me in writing." },
    reply: { company: "Please reply within 14 days.", bima_bharosa: "I request you to direct the insurer to review this claim.", ombudsman: "I request the Ombudsman to direct the insurer to settle this claim." },
    attach: "I attach:",
    bye: "Yours faithfully,",
    phone: `Phone: ${B}your phone number${E}`,
    you: `${B}your name${E}`,
    claimNo: `${B}claim number${E}`,
    date: `${B}date of their letter${E}`,
    amount: `${B}amount${E}`,
  },
  kn: {
    to: { company: "ಕುಂದುಕೊರತೆ ಅಧಿಕಾರಿಯವರಿಗೆ,", bima_bharosa: "IRDAI, ಬಿಮಾ ಭರೋಸಾ (ಕುಂದುಕೊರತೆ ವಿಭಾಗ) ಅವರಿಗೆ,", ombudsman: "ವಿಮಾ ಒಂಬುಡ್ಸ್‌ಮನ್ ಅವರಿಗೆ," },
    subj: {
      company: (c: string) => `ವಿಷಯ: ಕ್ಲೇಮ್ ${c} ಕುರಿತ ನಿರ್ಧಾರದ ವಿರುದ್ಧ ಮೇಲ್ಮನವಿ`,
      bima_bharosa: (c: string) => `ವಿಷಯ: ಕ್ಲೇಮ್ ${c} ಕುರಿತ ನಿರ್ಧಾರದ ಬಗ್ಗೆ ದೂರು`,
      ombudsman: (c: string) => `ವಿಷಯ: ಕ್ಲೇಮ್ ${c} ಕುರಿತು ವಿಮಾ ಕಂಪನಿಯ ವಿರುದ್ಧ ದೂರು`,
    },
    policy: "ಪಾಲಿಸಿ ಸಂಖ್ಯೆ",
    dear: "ಮಾನ್ಯರೇ,",
    full: (d: string, a: string, t: string) => `ನಿಮ್ಮ ${d} ದಿನಾಂಕದ ಪತ್ರದ ಬಗ್ಗೆ ಬರೆಯುತ್ತಿದ್ದೇನೆ. ಅದು ${t ? `${t}ಗಾಗಿ ` : ""}ನನ್ನ ${a} ಕ್ಲೇಮ್ ಅನ್ನು ತಿರಸ್ಕರಿಸಿದೆ.`,
    cut: (d: string, a: string, b: string) => `ನಿಮ್ಮ ${d} ದಿನಾಂಕದ ಪತ್ರದ ಬಗ್ಗೆ ಬರೆಯುತ್ತಿದ್ದೇನೆ. ಅದು ನನ್ನ ಕ್ಲೇಮ್ ಅನ್ನು ${a} ಇಂದ ${b}ಗೆ ಇಳಿಸಿದೆ.`,
    prior: (s: string) => `${s} ರಂದು ವಿಮಾ ಕಂಪನಿಗೆ ಮೇಲ್ಮನವಿ ಸಲ್ಲಿಸಿದ್ದೆ. ಸಮಸ್ಯೆ ಇನ್ನೂ ಬಗೆಹರಿದಿಲ್ಲ.`,
    why: "ನನ್ನ ಕಾರಣಗಳು:",
    ask: { strong: "ದಯವಿಟ್ಟು ಈ ನಿರ್ಧಾರವನ್ನು ಮರುಪರಿಶೀಲಿಸಿ ಸಂಪೂರ್ಣ ಕ್ಲೇಮ್ ಪಾವತಿಸಿ.", worth: "ದಯವಿಟ್ಟು ಈ ನಿರ್ಧಾರವನ್ನು ಮರುಪರಿಶೀಲಿಸಿ. ನಿಖರ ಷರತ್ತು ಮತ್ತು ಲೆಕ್ಕದ ವಿವರ ನೀಡಿ, ತಪ್ಪಾಗಿ ಕಡಿತ ಮಾಡಿದ ಮೊತ್ತ ಪಾವತಿಸಿ.", valid: "ದಯವಿಟ್ಟು ಈ ನಿರ್ಧಾರವನ್ನು ಮತ್ತೊಮ್ಮೆ ಪರಿಶೀಲಿಸಿ, ಲಿಖಿತವಾಗಿ ವಿವರಿಸಿ." },
    reply: { company: "ದಯವಿಟ್ಟು 14 ದಿನಗಳಲ್ಲಿ ಉತ್ತರಿಸಿ.", bima_bharosa: "ಈ ಕ್ಲೇಮ್ ಮರುಪರಿಶೀಲಿಸಲು ವಿಮಾ ಕಂಪನಿಗೆ ನಿರ್ದೇಶಿಸಬೇಕೆಂದು ವಿನಂತಿಸುತ್ತೇನೆ.", ombudsman: "ಈ ಕ್ಲೇಮ್ ಪಾವತಿಸಲು ವಿಮಾ ಕಂಪನಿಗೆ ನಿರ್ದೇಶಿಸಬೇಕೆಂದು ಒಂಬುಡ್ಸ್‌ಮನ್ ಅವರಲ್ಲಿ ವಿನಂತಿಸುತ್ತೇನೆ." },
    attach: "ಲಗತ್ತುಗಳು:",
    bye: "ತಮ್ಮ ವಿಶ್ವಾಸಿ,",
    phone: `ಫೋನ್: ${B}ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ${E}`,
    you: `${B}ನಿಮ್ಮ ಹೆಸರು${E}`,
    claimNo: `${B}ಕ್ಲೇಮ್ ಸಂಖ್ಯೆ${E}`,
    date: `${B}ಅವರ ಪತ್ರದ ದಿನಾಂಕ${E}`,
    amount: `${B}ಮೊತ್ತ${E}`,
  },
  hi: {
    to: { company: "सेवा में, शिकायत अधिकारी,", bima_bharosa: "सेवा में, IRDAI, बीमा भरोसा (शिकायत प्रकोष्ठ),", ombudsman: "सेवा में, बीमा लोकपाल," },
    subj: {
      company: (c: string) => `विषय: क्लेम ${c} पर फ़ैसले के ख़िलाफ़ अपील`,
      bima_bharosa: (c: string) => `विषय: क्लेम ${c} पर फ़ैसले की शिकायत`,
      ombudsman: (c: string) => `विषय: क्लेम ${c} के बारे में बीमा कंपनी के ख़िलाफ़ शिकायत`,
    },
    policy: "पॉलिसी नंबर",
    dear: "महोदय/महोदया,",
    full: (d: string, a: string, t: string) => `मैं आपके ${d} के पत्र के बारे में लिख रहा/रही हूँ। उसमें ${t ? `${t} के लिए ` : ""}मेरा ${a} का क्लेम रिजेक्ट किया गया।`,
    cut: (d: string, a: string, b: string) => `मैं आपके ${d} के पत्र के बारे में लिख रहा/रही हूँ। उसमें मेरा क्लेम ${a} से घटाकर ${b} किया गया।`,
    prior: (s: string) => `मैंने ${s} को बीमा कंपनी से अपील की थी। मामला अभी तक हल नहीं हुआ।`,
    why: "मेरे कारण:",
    ask: { strong: "कृपया इस फ़ैसले की दोबारा जाँच करें और पूरा क्लेम दें।", worth: "कृपया इस फ़ैसले की दोबारा जाँच करें। सही क्लॉज़ और पूरा हिसाब बताएँ, और ग़लत काटी गई रकम दें।", valid: "कृपया इस फ़ैसले को एक बार फिर देखें और लिखित में समझाएँ।" },
    reply: { company: "कृपया 14 दिनों में जवाब दें।", bima_bharosa: "मेरा अनुरोध है कि आप बीमा कंपनी को इस क्लेम की दोबारा जाँच का निर्देश दें।", ombudsman: "मेरा अनुरोध है कि लोकपाल बीमा कंपनी को यह क्लेम देने का निर्देश दें।" },
    attach: "संलग्न:",
    bye: "भवदीय,",
    phone: `फ़ोन: ${B}आपका फ़ोन नंबर${E}`,
    you: `${B}आपका नाम${E}`,
    claimNo: `${B}क्लेम नंबर${E}`,
    date: `${B}उनके पत्र की तारीख़${E}`,
    amount: `${B}रकम${E}`,
  },
} as const;

export function templateLetter(opts: {
  level: Level;
  lang: Lang;
  verdict: "strong" | "worth" | "valid";
  facts: LetterFacts;
  findings: Finding[];
}): string {
  const { level, lang, verdict, facts } = opts;
  const t = L[lang];
  const claim = facts.claim_number ?? t.claimNo;
  const date = facts.rejection_date ? fmtDate(facts.rejection_date) : t.date;
  const claimed = facts.claimed_amount !== null ? inr(facts.claimed_amount) : t.amount;
  const approved = facts.approved_amount ?? 0;

  const lines: string[] = [];
  lines.push(t.to[level]);
  if (level === "company" && facts.insurer) lines.push(facts.insurer);
  if (level !== "company" && facts.insurer) lines.push(`Re: ${facts.insurer}`);
  lines.push("");
  lines.push(t.subj[level](claim));
  if (facts.policy_number) lines.push(`${t.policy}: ${facts.policy_number}`);
  lines.push("");
  lines.push(t.dear);
  lines.push("");
  lines.push(approved > 0 && facts.claimed_amount !== null ? t.cut(date, claimed, inr(approved)) : t.full(date, claimed, facts.treatment ?? ""));
  if (level !== "company" && facts.sent_on) lines.push(t.prior(fmtDate(facts.sent_on)));
  lines.push("");

  const points = opts.findings.filter((x) => (verdict === "valid" ? true : x.strength !== "valid")).slice(0, 3);
  if (points.length) {
    lines.push(t.why);
    points.forEach((p, i) => {
      const tx = findingText(p, lang);
      const src = p.quote ? ` (${p.source_doc === "policy" ? "Policy" : p.source_doc === "discharge" ? "Discharge summary" : p.source_doc === "bill" ? "Hospital bill" : "Your letter"}${p.page ? `, p. ${p.page}` : ""})` : "";
      lines.push(`${i + 1}. ${tx.body}${src}`);
    });
    lines.push("");
  }
  lines.push(t.ask[verdict]);
  lines.push(t.reply[level]);
  lines.push("");
  lines.push(t.attach);
  attachments(lang, facts.files).forEach((a) => lines.push(`- ${a}`));
  lines.push("");
  lines.push(t.bye);
  lines.push(facts.patient ?? t.you);
  lines.push(t.phone);
  return lines.join("\n");
}

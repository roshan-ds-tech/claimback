/**
 * Three demo cases with a made-up insurer and made-up people: one per verdict.
 * Their verdicts are computed by our real rules engine at load time, never typed in.
 * The same page text is turned into downloadable PDFs by scripts/make-samples.ts.
 */
import { templateExplanation } from "@/lib/content/copy";
import { templateLetter } from "@/lib/appeal/letters";
import { disputedAmount, runRules, verdictFrom } from "@/lib/engine/rules";
import type { CaseView, ClauseMatch, DocKind, Explanation, Extracted, Lang, ReasonType } from "@/lib/types";

export const DEMO_INSURER = "Suraksha Health Insurance Co. (demo)";
export const DEMO_GRIEVANCE = "grievance@suraksha-demo.in";
const HEAD = `${DEMO_INSURER}\nClaims Department · 4th Floor, Demo Towers, MG Road, Bengaluru 560001 (demo address)\nGrievance Officer: ${DEMO_GRIEVANCE}`;

export type SampleDoc = { kind: DocKind; title: string; file: string; pages: string[] };
export type Sample = {
  slug: "strong" | "worth" | "valid";
  id: string;
  reasonType: ReasonType;
  x: Extracted;
  clauses: ClauseMatch[];
  docs: SampleDoc[];
  explanation: Partial<Record<Lang, Partial<Explanation>>>;
  card: { title: string; who: string; clause: string; amount: string };
};

const base = (over: Partial<Extracted>): Extracted => ({
  insurer: DEMO_INSURER,
  grievance_contact: { email: DEMO_GRIEVANCE, phone: null },
  policy_number: null,
  claim_number: null,
  patient_name: null,
  policy_first_start_date: null,
  continuous_cover_months: null,
  admission_date: null,
  discharge_date: null,
  rejection_letter_date: null,
  claimed_amount: null,
  approved_amount: null,
  decision: null,
  stated_reasons: [],
  diagnosis_from_hospital: null,
  cause_from_hospital: null,
  illness_cited: null,
  diagnosis_relation: null,
  fraud_alleged: false,
  ped_waiting_months_in_policy: null,
  accidents_exempt_from_initial_waiting: null,
  cut_applied_to_whole_bill: null,
  room_rent_limit_per_day: null,
  room_rent_limit_applied: null,
  room_rent_limit_quote: null,
  exclusion_matches_diagnosis: null,
  letter_reason_text: null,
  policy_text_chunks: [],
  evidence: { letter_reason: null, policy_start: null, diagnosis: null },
  missing_documents: [],
  treatment: null,
  ...over,
});

// ---------------- Case 1 · Old-illness rejection after 6 years → Strong ----------------
const S1_REASON =
  "The claim is repudiated under Clause 4.1 for non-disclosure of pre-existing disease (diabetes mellitus).";
const S1_START = "Policy start date: 12 March 2020. Renewed without break.";
const S1_DIAG = "Diagnosis: acute appendicitis. Laparoscopic appendectomy done.";
const S1_MORATORIUM =
  "4.3 Moratorium period: After completion of sixty continuous months of coverage, no claim shall be contestable on grounds of non-disclosure or misrepresentation, except for established fraud.";
const S1_41 =
  "4.1 Disclosure of information: The policy shall be void in the event of misrepresentation, mis-description or non-disclosure of any material fact, subject to Clause 4.3.";

const strong: Sample = {
  slug: "strong",
  id: "sample-strong",
  reasonType: "non_disclosure",
  x: base({
    policy_number: "SHI-HL-2020-118204",
    claim_number: "SHI/CL/2026/04812",
    patient_name: "Meera Rao (demo)",
    policy_first_start_date: "2020-03-12",
    admission_date: "2026-11-02",
    discharge_date: "2026-11-05",
    rejection_letter_date: "2026-11-21",
    claimed_amount: 185000,
    approved_amount: 0,
    decision: "full_rejection",
    stated_reasons: [
      {
        reason_type: "non_disclosure",
        their_words: "non-disclosure of pre-existing disease (diabetes mellitus)",
        clause_cited: "4.1",
      },
    ],
    diagnosis_from_hospital: "Acute appendicitis",
    cause_from_hospital: "illness",
    illness_cited: "diabetes",
    diagnosis_relation: "unrelated",
    letter_reason_text: S1_REASON,
    policy_text_chunks: [
      { ref: "4.1", page: 7, text: S1_41 },
      { ref: "4.3", page: 7, text: S1_MORATORIUM },
    ],
    evidence: {
      letter_reason: { doc: "letter", page: 1, text: S1_REASON },
      policy_start: { doc: "policy", page: 1, text: S1_START },
      diagnosis: { doc: "discharge", page: 1, text: S1_DIAG },
    },
    treatment: "Appendicitis surgery",
  }),
  clauses: [
    { ref: "4.3", page: 7, text: S1_MORATORIUM, similarity: 0.86 },
    { ref: "4.1", page: 7, text: S1_41, similarity: 0.83 },
  ],
  docs: [
    {
      kind: "letter",
      title: "Rejection letter",
      file: "case1-rejection-letter.pdf",
      pages: [
        `${HEAD}\n\nRef: SHI/CL/2026/04812\nDate: 21 November 2026\n\nTo: Ms Meera Rao (demo)\nPolicy number: SHI-HL-2020-118204\nHospital: City Care Hospital (demo), Bengaluru\nDate of admission: 02 November 2026\n\nSubject: Claim decision: repudiated\n\nDear Ms Meera Rao,\n\nWe have reviewed the documents submitted for claim SHI/CL/2026/04812.\n${S1_REASON}\nAmount claimed: Rs 1,85,000. Amount approved: Rs 0.\n\nIf you are not satisfied with this decision, you may write to our Grievance Officer at ${DEMO_GRIEVANCE}.\n\nAuthorised signatory\nClaims Department`,
      ],
    },
    {
      kind: "policy",
      title: "Policy schedule and wording",
      file: "case1-policy.pdf",
      pages: [
        `${DEMO_INSURER}\nPOLICY SCHEDULE\n\nPolicy number SHI-HL-2020-118204 · Plan: Family Floater · Sum insured ₹5,00,000\n${S1_START}\nCurrent period: 12 March 2026 to 11 March 2027\nInsured person: Meera Rao (demo), age 52`,
        `Section 1. Definitions\n1.1 Hospitalisation means admission in a hospital for at least 24 consecutive hours.\n1.2 Pre-existing disease means any condition diagnosed within 36 months before the first policy.`,
        `Section 2. Cover\n2.1 We pay for in-patient treatment up to the sum insured.\n2.2 Day-care procedures are covered.`,
        `Section 3. Waiting periods\n3.1 Initial waiting period: 30 days, except for accidents.\n3.2 Pre-existing diseases are covered after 36 months of continuous cover.`,
        `Section 3 (continued)\n3.3 Specific illnesses such as cataract and hernia are covered after 24 months.`,
        `Section 3 (continued)\n3.4 Room rent: up to 1% of the sum insured per day.`,
        `Section 4. Conditions\n${S1_41}\n4.2 Permanent exclusions are listed in Annexure A.\n${S1_MORATORIUM}`,
      ],
    },
    {
      kind: "discharge",
      title: "Hospital discharge summary",
      file: "case1-discharge-summary.pdf",
      pages: [
        `City Care Hospital (demo), Bengaluru\nDISCHARGE SUMMARY\n\nPatient: Meera Rao (demo) · Age 52 · Female\nAadhaar: XXXX XXXX 4821\nAdmitted 02 Nov 2026 with pain in the lower right abdomen. Ultrasound done on admission.\n${S1_DIAG}\nPast history: type 2 diabetes mellitus, on tablets.\nDischarged 05 Nov 2026 in a stable condition.\nTreating surgeon: Dr A. Kumar (demo)`,
      ],
    },
  ],
  explanation: {
    en: {
      sentence: "They rejected your full claim of ₹1,85,000. Your policy does not support this.",
      meaning: "They say you hid diabetes when you bought the policy. So they won’t pay for your appendicitis surgery.",
    },
    kn: {
      meaning:
        "ಪಾಲಿಸಿ ಖರೀದಿಸುವಾಗ ನೀವು ಮಧುಮೇಹವನ್ನು ಮುಚ್ಚಿಟ್ಟಿದ್ದೀರಿ ಎನ್ನುತ್ತಾರೆ. ಅದಕ್ಕಾಗಿ ನಿಮ್ಮ ಅಪೆಂಡಿಸೈಟಿಸ್ ಶಸ್ತ್ರಚಿಕಿತ್ಸೆಗೆ ಪಾವತಿಸುವುದಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ.",
    },
    hi: { meaning: "वे कहते हैं कि पॉलिसी लेते समय आपने डायबिटीज़ छिपाई। इसलिए वे आपकी अपेंडिसाइटिस सर्जरी का भुगतान नहीं करेंगे।" },
  },
  card: {
    title: "“You didn’t tell us about diabetes”",
    who: "Meera, 52 · policy held 6 years · appendicitis",
    clause: "Repudiated under Clause 4.1 for non-disclosure of pre-existing disease.",
    amount: "Claimed ₹1,85,000",
  },
};

// ---------------- Case 2 · Room-rent cut on the whole bill → Worth appealing ----------------
const S2_REASON =
  "Proportionate deduction applied as room exceeded eligible category (Clause 3.4). Eligible room rent: Rs 4,000 per day.";
const S2_PROP = "Proportionate deduction shall not apply to pharmacy, implants and consumables.";
const S2_ROOM = "Room rent: up to 1% of Sum Insured per day.";
const S2_34 =
  "3.4 Room rent limits. Where the room category exceeds the eligible limit, charges may be reduced in proportion.";

const worth: Sample = {
  slug: "worth",
  id: "sample-worth",
  reasonType: "room_rent_proportionate",
  x: base({
    policy_number: "SHI-HL-2022-094417",
    claim_number: "SHI/CL/2026/03911",
    patient_name: "Arjun Mehta (demo)",
    policy_first_start_date: "2022-06-01",
    admission_date: "2026-10-28",
    discharge_date: "2026-10-31",
    rejection_letter_date: "2026-11-18",
    claimed_amount: 210000,
    approved_amount: 165000,
    decision: "partial_cut",
    stated_reasons: [
      {
        reason_type: "room_rent_proportionate",
        their_words: "Proportionate deduction applied as room exceeded eligible category",
        clause_cited: "3.4",
      },
    ],
    diagnosis_from_hospital: "Torn knee ligament (ACL)",
    cause_from_hospital: "accident",
    cut_applied_to_whole_bill: true,
    room_rent_limit_per_day: 5000,
    room_rent_limit_applied: 4000,
    room_rent_limit_quote: { doc: "policy", page: 2, text: S2_ROOM },
    letter_reason_text: S2_REASON,
    policy_text_chunks: [
      { ref: "3.4", page: 12, text: S2_34 },
      { ref: "3.4(b)", page: 12, text: S2_PROP },
      { ref: null, page: 2, text: S2_ROOM },
    ],
    evidence: {
      letter_reason: { doc: "letter", page: 1, text: S2_REASON },
      policy_start: null,
      diagnosis: {
        doc: "discharge",
        page: 1,
        text: "Diagnosis: complete tear of the anterior cruciate ligament, right knee.",
      },
    },
    treatment: "Knee ligament surgery",
  }),
  clauses: [
    { ref: "3.4(b)", page: 12, text: S2_PROP, similarity: 0.84 },
    { ref: "3.4", page: 12, text: S2_34, similarity: 0.81 },
    { ref: null, page: 2, text: S2_ROOM, similarity: 0.74 },
  ],
  docs: [
    {
      kind: "letter",
      title: "Claim settlement letter",
      file: "case2-settlement-letter.pdf",
      pages: [
        `${HEAD}\n\nRef: SHI/CL/2026/03911\nDate: 18 November 2026\n\nTo: Mr Arjun Mehta (demo)\nPolicy number: SHI-HL-2022-094417\n\nSubject: Claim settlement with deductions\n\nDear Mr Arjun Mehta,\n\nYour claim SHI/CL/2026/03911 has been settled.\nAmount claimed: Rs 2,10,000. Amount approved: Rs 1,65,000. Deduction: Rs 45,000.\n${S2_REASON}\nThe deduction has been applied to all hospital charges in the same ratio.\n\nFor any grievance, write to ${DEMO_GRIEVANCE}.\n\nAuthorised signatory`,
      ],
    },
    {
      kind: "policy",
      title: "Policy wording",
      file: "case2-policy.pdf",
      pages: [
        `${DEMO_INSURER}\nPOLICY SCHEDULE (page 1 of 2)\n\nPolicy number SHI-HL-2022-094417 · Plan: Individual · First start: 01 June 2022\nInsured person: Arjun Mehta (demo), age 38`,
        `POLICY SCHEDULE (page 2 of 2)\nSum insured: ₹5,00,000 · Co-payment: nil\n${S2_ROOM}\nICU: up to 2% of Sum Insured per day.`,
        ...Array.from(
          { length: 9 },
          (_, i) => `Policy wording · page ${i + 3}\nGeneral terms and conditions (demo text).`,
        ),
        `Section 3.4 Room rent limits\n${S2_34}\n${S2_PROP}\nThe deduction shall apply only to charges that vary with the room category.`,
      ],
    },
    {
      kind: "discharge",
      title: "Hospital discharge summary",
      file: "case2-discharge-summary.pdf",
      pages: [
        `Sunrise Ortho Hospital (demo), Pune\nDISCHARGE SUMMARY\n\nPatient: Arjun Mehta (demo) · Age 38 · Male\nAdmitted 28 Oct 2026 after a fall while playing football.\nDiagnosis: complete tear of the anterior cruciate ligament, right knee.\nArthroscopic ACL reconstruction done. Implant: graft fixation screws.\nRoom: single private room, Rs 6,500 per day.\nPharmacy, implants and consumables: Rs 62,000.\nDischarged 31 Oct 2026.`,
      ],
    },
  ],
  explanation: {
    en: {
      sentence: "They cut ₹45,000. Part of this cut may not be allowed.",
      meaning:
        "Your room cost more than your plan allows. So they cut a share of every charge on the bill, not just the room.",
    },
  },
  card: {
    title: "Room-rent cut on the whole bill",
    who: "Arjun, 38 · ₹45,000 cut from ₹2,10,000",
    clause: "Proportionate deduction applied as room exceeded eligible category.",
    amount: "Cut ₹45,000",
  },
};

// ---------------- Case 3 · Cosmetic surgery, clearly excluded → Looks valid ----------------
const S3_REASON = "The claim is not payable under Clause 4.2 (permanent exclusions): cosmetic or aesthetic treatment.";
const S3_EXCL =
  "Cosmetic or aesthetic treatment of any description is excluded, unless needed after an accident, burn or cancer.";

const valid: Sample = {
  slug: "valid",
  id: "sample-valid",
  reasonType: "exclusion",
  x: base({
    policy_number: "SHI-HL-2023-051190",
    claim_number: "SHI/CL/2026/02775",
    patient_name: "Kavya Iyer (demo)",
    policy_first_start_date: "2023-08-15",
    admission_date: "2026-10-10",
    discharge_date: "2026-10-11",
    rejection_letter_date: "2026-11-04",
    claimed_amount: 95000,
    approved_amount: 0,
    decision: "full_rejection",
    stated_reasons: [{ reason_type: "exclusion", their_words: "cosmetic or aesthetic treatment", clause_cited: "4.2" }],
    diagnosis_from_hospital: "Rhinoplasty for appearance",
    cause_from_hospital: "unknown",
    exclusion_matches_diagnosis: true,
    letter_reason_text: S3_REASON,
    policy_text_chunks: [{ ref: "4.2", page: 9, text: S3_EXCL }],
    evidence: {
      letter_reason: { doc: "letter", page: 1, text: S3_REASON },
      policy_start: null,
      diagnosis: {
        doc: "discharge",
        page: 1,
        text: "Procedure: rhinoplasty, done at the patient's request to change the shape of the nose.",
      },
    },
    treatment: "Nose surgery",
  }),
  clauses: [{ ref: "4.2", page: 9, text: S3_EXCL, similarity: 0.88 }],
  docs: [
    {
      kind: "letter",
      title: "Rejection letter",
      file: "case3-rejection-letter.pdf",
      pages: [
        `${HEAD}\n\nRef: SHI/CL/2026/02775\nDate: 04 November 2026\n\nTo: Ms Kavya Iyer (demo)\nPolicy number: SHI-HL-2023-051190\n\nSubject: Claim decision\n\nDear Ms Kavya Iyer,\n\n${S3_REASON}\nAmount claimed: Rs 95,000. Amount approved: Rs 0.\n\nYou may write to ${DEMO_GRIEVANCE} if you want us to review this decision.\n\nAuthorised signatory`,
      ],
    },
    {
      kind: "policy",
      title: "Policy wording",
      file: "case3-policy.pdf",
      pages: [
        ...Array.from(
          { length: 8 },
          (_, i) => `Policy wording · page ${i + 1}\nGeneral terms and conditions (demo text).`,
        ),
        `Section 4.2 Permanent exclusions. The company shall not be liable to make any payment for the following:\n${S3_EXCL}\nTreatment for obesity or weight control.\nDental treatment unless needed after an accident.`,
      ],
    },
    {
      kind: "discharge",
      title: "Hospital discharge summary",
      file: "case3-discharge-summary.pdf",
      pages: [
        `Lotus Day Care Clinic (demo), Chennai\nDISCHARGE SUMMARY\n\nPatient: Kavya Iyer (demo) · Age 29 · Female\nProcedure: rhinoplasty, done at the patient's request to change the shape of the nose.\nNo history of injury, burn or cancer.\nAdmitted 10 Oct 2026, discharged 11 Oct 2026.`,
      ],
    },
  ],
  explanation: {
    en: {
      sentence: "This rejection looks valid. Your policy does not cover cosmetic surgery.",
      meaning:
        "They say the surgery was to change how you look, not to treat an illness or injury. Your policy does not pay for that.",
    },
    kn: { sentence: "ಈ ತಿರಸ್ಕಾರ ಸರಿಯಾಗಿರುವಂತಿದೆ. ನಿಮ್ಮ ಪಾಲಿಸಿ ಸೌಂದರ್ಯ ಶಸ್ತ್ರಚಿಕಿತ್ಸೆಯನ್ನು ಒಳಗೊಳ್ಳುವುದಿಲ್ಲ." },
    hi: { sentence: "यह रिजेक्शन सही लगता है। आपकी पॉलिसी कॉस्मेटिक सर्जरी कवर नहीं करती।" },
  },
  card: {
    title: "Cosmetic surgery not covered",
    who: "Kavya, 29 · nose surgery done for looks",
    clause: "Cosmetic or aesthetic treatment is a permanent exclusion.",
    amount: "Claimed ₹95,000",
  },
};

export const SAMPLES: Sample[] = [strong, worth, valid];

export function getSample(slugOrId: string): Sample | null {
  const s = slugOrId.replace(/^sample-/, "");
  return SAMPLES.find((x) => x.slug === s) ?? null;
}

/** Build the full Result-page view for a sample, in any language, with our engine. */
export function sampleView(sample: Sample, lang: Lang): CaseView {
  const findings = runRules({
    facts: sample.x,
    reasonType: sample.reasonType,
    classifierAgrees: true,
    clauses: sample.clauses,
    today: "2026-12-05",
  });
  const verdict = verdictFrom(findings);
  const tmpl = templateExplanation(verdict, findings, sample.x, sample.reasonType, lang);
  const explanation: Explanation = { ...tmpl, ...(sample.explanation[lang] ?? {}) };
  const facts = {
    insurer: sample.x.insurer,
    grievance_email: DEMO_GRIEVANCE,
    policy_number: sample.x.policy_number,
    claim_number: sample.x.claim_number,
    patient: sample.x.patient_name,
    treatment: sample.x.treatment,
    rejection_date: sample.x.rejection_letter_date,
    claimed_amount: sample.x.claimed_amount,
    approved_amount: sample.x.approved_amount,
    files: sample.docs.map((d) => d.kind),
  };
  return {
    id: sample.id,
    is_sample: true,
    slug: sample.slug,
    status: "done",
    language: lang,
    verdict,
    insurer: sample.x.insurer,
    patient: sample.x.patient_name,
    policy_number: sample.x.policy_number,
    claim_number: sample.x.claim_number,
    treatment: sample.x.treatment,
    claimed_amount: sample.x.claimed_amount,
    approved_amount: sample.x.approved_amount,
    disputed_amount: disputedAmount(sample.x.claimed_amount, sample.x.approved_amount),
    rejection_date: sample.x.rejection_letter_date,
    grievance_email: DEMO_GRIEVANCE,
    reason_type: sample.reasonType,
    reason_confidence: 0.86,
    needs_check: false,
    findings,
    explanation,
    letter: {
      level: "company",
      language: lang,
      body: templateLetter({ level: "company", lang, verdict, facts, findings }),
    },
    events: [],
    files: sample.docs.map((d) => d.file),
    docs: sample.docs.map((d) => ({
      kind: d.kind,
      name: d.title,
      pages: d.pages.map((text, i) => ({ page: i + 1, text })),
    })),
    created_at: "2026-12-05T09:00:00.000Z",
  };
}

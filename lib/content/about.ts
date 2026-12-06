/** Copy for the About page (English): steps, features, rules, stack and the three Gemini prompts. */

export const STEPS = [
  {
    n: "1",
    t: "Upload the letter",
    d: "A phone photo of the rejection letter is enough. Adding the policy, discharge summary and hospital bill gives better results.",
  },
  {
    n: "2",
    t: "Get a clear answer",
    d: "In about 30 seconds: Strong case, Worth appealing or Looks valid. Every reason quotes the exact line and page from your own papers.",
  },
  {
    n: "3",
    t: "Complain from here",
    d: "A ready letter, sent by email to the insurer, IRDAI or the Insurance Ombudsman. We track the deadlines and remind you to escalate.",
  },
];

export const FEATURES = [
  ["Plain-language verdict", "Strong, Worth appealing or Looks valid, with the money at stake."],
  ["Proof from your papers", "Each reason shows the exact line and page it relies on."],
  [
    "Complaint filed for you",
    "Emailed to the insurer's grievance officer, IRDAI or one of 17 Ombudsman offices. Replies go to the family.",
  ],
  ["Ombudsman form, filled in", "A PDF in the Rule 14 format, attached automatically."],
  ["Ask about your policy", "Type or speak a question; answers quote only your documents."],
  ["Deadlines and reminders", "A tracker for every step, and an email when it's time to escalate."],
  ["Three languages", "English, ಕನ್ನಡ and हिंदी, with read-aloud."],
  ["Private by design", "No sign-up. Files are deleted right after reading. Aadhaar and phone numbers are masked."],
];

export const RULES = [
  [
    "R1",
    "5-year moratorium",
    "After 60 months of continuous cover, non-disclosure can't be used without proven fraud.",
  ],
  ["R2", "Pre-existing disease cap", "The waiting period for pre-existing diseases can't exceed 36 months."],
  ["R3", "Accidents", "The first 30-day waiting period doesn't apply to accidents."],
  ["R4", "Unrelated illness", "Treatment unrelated to the cited old illness can't be refused for it."],
  ["R5", "Room rent", "Proportionate cuts can't touch medicines, implants or consumables."],
  ["R6", "Missing papers", "A claim can't simply be closed for documents that can be sent later."],
  ["R7", "Vague reasons", "A rejection should name the clause; vague or non-payable cuts need an item list."],
  [
    "R8",
    "Clear exclusions",
    "If the policy excludes the treatment in plain words, ClaimBack says the rejection looks valid.",
  ],
];

export const STACK = [
  ["Frontend", "Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Motion"],
  [
    "AI: reading and writing only",
    "Google Gemini via @google/genai, JSON-schema output validated with zod, model fallback",
  ],
  [
    "Decision engine (no AI)",
    "Rules R1–R8 and deadlines D1–D2 in TypeScript; k-NN classifier on gte-small embeddings; pgvector clause search",
  ],
  ["Data", "Supabase Postgres with pgvector, private Storage, anonymous Auth, row-level security on every table"],
  ["Email", "Resend with a verified domain (or Gmail SMTP); reply-to and copy go to the family"],
  [
    "Hosting and quality",
    "Vercel (Mumbai region), GitHub Actions CI, 157 unit and 136 browser tests, and a live end-to-end test kit",
  ],
];

/** The three Gemini prompts (excerpts from lib/gemini/), with how each is constrained and checked. */
export const PROMPTS = [
  {
    name: "1 · READ",
    job: "Turn photos and PDFs into facts and exact quotes",
    excerpt:
      'Quote, never paraphrase, in every "text", "their_words", "letter_reason_text" and evidence field. Copy words exactly.\nUse null when a fact is not in the documents. Never guess.\n…\nDo not decide whether the rejection is fair. Only read.',
    output: "JSON matching a strict schema: dates, amounts, reasons, diagnosis, clauses, page-level evidence",
    guard: "Schema-enforced output, zod validation, Aadhaar and phone masking before anything is saved",
    fallback:
      "Retry, then the next Gemini model; an unreadable upload gets clear photo tips, and the files are still deleted",
  },
  {
    name: "2 · WRITE",
    job: "Explain the engine's decision and draft the letter",
    excerpt:
      'A rules engine has ALREADY decided this case. You must not change its verdict or add facts.\n…\n"reasons": one item per finding above, same order, same "key", max 3.\n…\nStyle: short sentences of at most 15 words. Simple words, about a 6th-grade reading level.',
    output:
      "Verdict sentence, 2-line meaning, one plain reason per finding, jargon glossary, appeal letter in EN/KN/HI",
    guard: "Only findings from our rules are passed in; reasons without a matching finding key are dropped",
    fallback: "Hand-written templates in all three languages; the verdict and proof are unchanged",
  },
  {
    name: "3 · ASK",
    job: "Answer a family's question from their own documents",
    excerpt:
      "Use ONLY the sources below. They are the family's own documents.\nIf the sources don't answer the question, set found=false and say so in one sentence, then suggest asking the insurer in writing.\n…\nCite 1 to 3 sources: copy the exact supporting words (in their original language) into \"quote\".",
    output: "Answer in the user's language plus 1–3 citations, each a source id and an exact quote",
    guard: "Every quote is checked word for word against the source it names; unmatched quotes are dropped",
    fallback:
      'No matching quote: the answer is marked "confirm with your insurer"; quota exhausted: a clear "busy" message',
  },
];

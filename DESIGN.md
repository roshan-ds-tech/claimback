# ClaimBack: design document

> **Insurance claim rejected? Find out if it's fair, and get your money back.**

ClaimBack reads a health insurance rejection letter, explains it in plain words, checks it against the policy, writes the appeal letter, and shows exactly where to complain next, with official links and deadlines.

---

## 1. Simplicity rules (every screen must follow these)

1. **One job per screen.** Home → Upload → Result. Nothing else is needed to get value.
2. **Short sentences.** At most 12–15 words each. Write "Your claim was cut by ₹45,000", not "A partial repudiation was effected".
3. **At most 3 points per section.** Anything more goes behind a "Show more" link.
4. **A traffic-light verdict comes first.** The user knows the answer in 2 seconds, before reading anything else.
5. **One next step, made big.** The full complaint ladder is visible but folded away.
6. **No legal words without meaning.** Every term like "repudiation", "moratorium" or "PED" shows its meaning on tap, e.g. "PED = an illness you had before buying the policy".
7. **Three languages.** English, ಕನ್ನಡ and हिंदी, switched with one tap at the top. A 🔊 **Read aloud** button sits on every result card.
8. **Honest, never pushy.** The app says "Strong case to appeal", never "You will win". The disclaimer is one line, at the bottom.

---

## 2. The user journey (3 steps)

```
 ┌──────────────┐     ┌──────────────────────┐     ┌──────────────────────────────┐
 │ 1. UPLOAD    │ ──▶ │ 2. CLAIMBACK READS   │ ──▶ │ 3. YOUR RESULT               │
 │ rejection    │     │ letter + policy +    │     │ ● Verdict (green/amber/grey)  │
 │ letter       │     │ hospital summary     │     │ ● What it means (2 lines)     │
 │ (+ policy,   │     │ (about 20 seconds)   │     │ ● Why it may be wrong (≤3)    │
 │ + discharge  │     │                      │     │ ● Appeal letter, ready        │
 │ summary)     │     │                      │     │ ● Where to complain + links   │
 └──────────────┘     └──────────────────────┘     └──────────────────────────────┘
                                                                 │
                                                                 ▼
                                               ┌─────────────────────────────────┐
                                               │ 4. TRACK (optional)             │
                                               │ "I sent it" → next deadline,    │
                                               │ reminder in the phone calendar, │
                                               │ next-level letter when needed   │
                                               └─────────────────────────────────┘
```

**The escalation ladder the app guides people through.** The user is only shown the level they're at now.

| Level | Where | When | Cost |
|---|---|---|---|
| 1 | **Insurance company's grievance officer.** The contact is printed on the rejection letter; the app finds it automatically | First, always | Free |
| 2 | **IRDAI Bima Bharosa portal**, or call 155255 | If there's no reply or the reply is unfair. Insurers are expected to resolve complaints in about 2 weeks | Free |
| 3 | **Insurance Ombudsman** (cioins.co.in) | After the company rejects the complaint, or doesn't reply within 1 month. File within 1 year. Claims up to ₹50 lakh. The decision binds the insurer | Free, no lawyer needed |
| 4 | **Consumer Commission** via e-Jagriti | Other route, or for claims above ₹50 lakh. File within 2 years | Small fee |
| ➕ | **Free legal aid** (NALSA, call 15100) | If the user wants a free lawyer at any stage | Free |

---

## 3. Pages

There are 5 pages. The first 3 are the core product.

### Page 1: Home `/`
- Big line: **"Insurance claim rejected? Let's check if it's fair."**
- One button: **[Check my rejection]**. A smaller link below it: **[Try a sample case]**, which shows judges the full result in one click.
- 3 small icons: *Upload → We read it → Get your appeal letter*.
- One trust line: "Free. No sign-up. Your files are deleted after reading."
- One number that makes the problem real: "About ₹30,000 crore of health claims were rejected or cut in India last year."
- Language switch in the top bar.

### Page 2: Check `/check`
A single screen. No sign-up form.

```
  Rejection letter *            [ 📷 Photo ]  [ 📄 PDF ]
  Policy document  (better results)   [ add ]
  Hospital discharge summary (better results) [ add ]

  How much did you claim?   ₹ [        ]
  How much did they pay?    ₹ [   0    ]   (0 if fully rejected)

  [ Check my case ]
  🔒 Files are deleted right after reading. Don't upload Aadhaar.
```
- Only the rejection letter is required. The other two improve accuracy, and the app says so.
- The two amount fields are optional, because the AI also reads them from the letter.
- While waiting, a progress line with 3 short stages: *Reading your letter… Checking your policy… Writing your appeal…*

### Page 3: Result `/case/[id]`
Cards in this order, one idea per card:

```
 ┌────────────────────────────────────────────────────────────┐
 │ 🟢 STRONG CASE TO APPEAL                         🔊  ⋯     │
 │ They cut ₹45,000. Your policy does not support this cut.  │
 └────────────────────────────────────────────────────────────┘
 ┌ What their letter means ─────────────────────────────────── ┐
 │ "They say your knee problem existed before you bought the   │
 │  policy, so they will not pay."                             │
 └─────────────────────────────────────────────────────────────┘
 ┌ Why this may be wrong (2) ───────────────────────────────── ┐
 │ 1. You have had this policy for 6 years. After 5 years,     │
 │    they cannot reject for "not telling" unless it is fraud. │
 │    📎 Policy page 14, clause 4.2  [see the line]            │
 │ 2. The hospital says the knee injury was from a fall last   │
 │    month, not an old illness.  📎 Discharge summary         │
 └─────────────────────────────────────────────────────────────┘
 ┌ ✅ Your next step ───────────────────────────────────────── ┐
 │ Send this letter to the company's grievance officer.        │
 │ grievance@<insurer-from-your-letter>                         │
 │ [ View letter ]  [ ✉ Email it ]  [ ⬇ PDF ]  [ WhatsApp ]   │
 │ Then wait up to 2 weeks for a reply.                        │
 │ [ I have sent it ✓ ]  → sets a reminder                      │
 └─────────────────────────────────────────────────────────────┘
 ┌ If they still say no ▸ (folded) ───────────────────────── ┐
 │ Bima Bharosa → Ombudsman → Consumer Commission, each with  │
 │ an official link, "when to use", deadline and documents    │
 └─────────────────────────────────────────────────────────────┘
 ┌ Documents to attach ▸ (folded) ───────────────────────────┐
 │ ☐ Rejection letter ☐ Policy copy ☐ Discharge summary       │
 │ ☐ Hospital bills ☐ ID proof                                 │
 └─────────────────────────────────────────────────────────────┘
  Not legal advice. ClaimBack helps you understand and complain.
```

**Verdict levels:**

| Verdict | Meaning |
|---|---|
| 🟢 **Strong case to appeal** | At least one clear rule or fact contradicts the rejection |
| 🟡 **Worth appealing** | The reason is unclear, vague or partly wrong; ask them to explain |
| ⚪ **Rejection looks valid** | The policy seems to support it. The app explains why kindly, and still shows how to ask for a review |

**Evidence first.** Every "why it may be wrong" point quotes the exact line from the user's own document, with its page number. Tapping **[see the line]** highlights it. This is what makes judges trust the output.

### Page 4: My cases `/cases`
- A list of the user's cases: insurer, amount, a stage chip (*Letter sent*, *Waiting for reply*, *Ombudsman*), and **next deadline in N days**.
- No login: the case is saved to this device with an anonymous session. An optional "Save with email" link lets the user open it on another phone.

### Page 5: Know your rights `/rights`
Six simple cards in plain words. Each has "what it means for you" and an official source link:
1. After 5 years of continuous cover, they can't reject for "you didn't tell us" unless it's fraud.
2. The waiting period for old illnesses can't be more than 3 years.
3. You can always complain first to the company, for free.
4. The Ombudsman is free, needs no lawyer, and its decision binds the insurer, for claims up to ₹50 lakh.
5. Only use the official complaint websites. IRDAI has warned about fake ones.
6. Free legal aid is available: NALSA, 15100.

### Stretch page: Before you buy `/policy-check`
The same engine, before purchase. Upload a policy brochure or wording and see the 5 things most likely to get a claim rejected later: room-rent cap, waiting periods, consumables, sub-limits and co-pay.

---

## 4. Features

**Priority 0 = must ship today. Priority 1 = ship if time allows. Priority 2 = say "coming next" in the demo.**

| Priority | Feature | What it does |
|---|---|---|
| 0 | Upload by photo or PDF | Phone camera photo or PDF, up to 3 documents |
| 0 | Plain-language explanation | What the rejection says, in 2 lines |
| 0 | Traffic-light verdict | Strong / Worth appealing / Looks valid |
| 0 | "Why it may be wrong" with proof | Up to 3 points, each quoting the policy or hospital document with a page number |
| 0 | Appeal letter generator | Filled with policy number, claim number, dates, amounts, clause numbers and the user's points. Editable |
| 0 | Next step with official links | One big next action, plus the folded ladder |
| 0 | Sample cases | 3 demo cases, explained in §6 |
| 0 | Language switch | English, Kannada, Hindi for all results and the letter |
| 1 | Read aloud 🔊 | Browser speech, free, for people who find reading hard |
| 1 | Download, email, WhatsApp | PDF download, a pre-filled email to the grievance officer, a WhatsApp share link |
| 1 | Deadline tracker | "I sent it" → computes the next date, gives an **Add to calendar** file |
| 1 | Next-level letter | One tap: the Bima Bharosa complaint text or the Ombudsman complaint letter, built from the same case |
| 1 | Grievance contact finder | Pulls the insurer's grievance email or phone from the rejection letter |
| 1 | Money view | Claimed vs paid vs disputed, as one bar |
| 2 | Before-you-buy policy check | §3 stretch page |
| 2 | Save with email | Magic-link login to open cases on another device |
| 2 | Voice input | "Tell us what happened" by voice, using browser speech recognition |

---

## 5. Official links (built into the app)

| Use | Link | Shown when |
|---|---|---|
| Complain to IRDAI | https://bimabharosa.irdai.gov.in · call **155255** or 1800 4254 732 · complaints@irdai.gov.in | Level 2 |
| IRDAI policyholder help | https://policyholder.gov.in | Rights page |
| Insurance Ombudsman (file online) | https://www.cioins.co.in | Level 3 |
| Consumer Commission e-filing | https://e-jagriti.gov.in | Level 4, or above ₹50 lakh |
| National Consumer Helpline | https://consumerhelpline.gov.in · **1915** | Level 4 helper |
| Free legal aid | https://nalsa.gov.in · **15100** | Always, as a small footer chip |

**Before launch:** open every link once to confirm it loads, and add a "Beware of fake complaint websites" note, since IRDAI has flagged at least one fake site.

---

## 6. Sample cases (for judges)

All three use a **made-up insurer, "Suraksha Health Insurance Co. (demo)"**, and made-up people. No real company is shown.

1. **Old-illness rejection after 6 years.** Rejected for "non-disclosure of diabetes"; the treatment was appendicitis. → 🟢 Strong (the 5-year rule, and an unrelated illness).
2. **Room-rent cut.** The patient took a room above the cap, and the insurer cut the *whole bill* by the same percentage. → 🟡 Worth appealing (asks them to show which items the cut was applied to).
3. **Valid rejection.** Cosmetic surgery, excluded in plain words. → ⚪ Looks valid (explains kindly, with a link to ask for a review).

---

## 7. System architecture

```
                         Browser (phone first)
           Next.js pages · language switch · read aloud · PDF view
                                   │  HTTPS
                                   ▼
 ┌─────────────────────────── Vercel (free Hobby plan) ─────────────────────────┐
 │  Next.js 16 App Router (TypeScript)                                          │
 │                                                                               │
 │  /api/cases ──────────────┐                                                   │
 │  /api/cases/:id/analyze ──┼──▶  Analysis pipeline                             │
 │  /api/cases/:id/letter ───┘     1. Extract  (Gemini, JSON schema)  ─────────┐ │
 │  /api/cases/:id/events          2. Rule checks (plain TypeScript code)      │ │
 │  /api/cases/:id/calendar        3. Verdict  (code: rules + AI findings)     │ │
 │  /api/cron/cleanup (daily)      4. Explain + letter (Gemini)  ──────────────┤ │
 └───────────────┬───────────────────────────────────────────────────────────┬─┘ │
                 │                                                           │   │
                 ▼                                                           ▼   │
 ┌──────── Supabase (your Pro plan) ─────────┐              ┌──── Google Gemini API ────┐
 │ Auth: anonymous sessions (no sign-up)     │              │ Free tier, Flash model     │
 │ Storage: private bucket "uploads"         │              │ Reads PDFs and photos      │
 │   files deleted right after reading       │              │ Returns structured JSON    │
 │ Postgres: cases, findings, letters,       │              └────────────────────────────┘
 │   case_events  (row-level security on)    │
 └───────────────────────────────────────────┘
```

**Why each piece:**

| Piece | Why |
|---|---|
| **Next.js on Vercel** | Pages and API in one project, free hosting, quick to deploy, and a stack you already know |
| **Supabase** | Anonymous sign-in, so there's no sign-up form; private storage, so phone photos skip Vercel's 4.5 MB request limit; Postgres with row-level security |
| **Gemini** | Reads PDFs and phone photos directly, returns JSON that matches a schema, handles Kannada and Hindi, and fits the Google for Developers theme. Free tier |
| **Rule checks in code, not in the AI** | Deadlines, the 5-year rule, the 3-year waiting cap and the ₹50 lakh limit are fixed facts. Code gets them right every time; the AI only reads documents and writes text. This keeps the AI grounded, and is a strong point to tell judges |

**Everything is free:** Gemini free tier, Vercel Hobby, your existing Supabase Pro, and a calendar file instead of paid reminder services.

---

## 8. The analysis pipeline

### Step 1: Extract (one Gemini call, all documents together)
Gemini returns JSON that matches a fixed schema:
```json
{
  "insurer": "…", "grievance_contact": {"email": "…", "phone": "…"},
  "policy_number": "…", "claim_number": "…", "patient_name": "…",
  "policy_first_start_date": "YYYY-MM-DD", "continuous_cover_months": 0,
  "admission_date": "…", "discharge_date": "…", "rejection_letter_date": "…",
  "claimed_amount": 0, "approved_amount": 0,
  "decision": "full_rejection | partial_cut",
  "stated_reasons": [{"reason_type": "non_disclosure | ped_waiting | initial_waiting | exclusion | room_rent_proportionate | non_payable_items | missing_documents | not_medically_necessary | other",
                      "their_words": "…", "clause_cited": "…"}],
  "diagnosis_from_hospital": "…", "cause_from_hospital": "accident | illness | unknown",
  "policy_clauses": [{"ref": "4.2", "page": 14, "text": "…"}],
  "missing_documents": ["policy"]
}
```
**Guardrails:**
- Quote, never paraphrase, inside `text` and `their_words`.
- Use `null` when a fact isn't in the documents. Never guess.
- Mask Aadhaar and phone numbers before saving, using a regex.

### Step 2: Rule checks (plain TypeScript, no AI)

| Rule | Fires when | Strength |
|---|---|---|
| R1 · 5-year protection | The reason is non-disclosure or misrepresentation, and continuous cover is at least 60 months | 🟢 strong (unless fraud is alleged) |
| R2 · Old-illness waiting cap | The reason is a pre-existing-disease (PED) waiting period, and cover months are at least the policy's PED period (never more than 36) | 🟢 strong |
| R3 · Accident vs waiting period | The reason is the initial waiting period, and the hospital says accident | 🟢 strong (if the policy says accidents are exempt, which Step 1 reads) |
| R4 · Unrelated illness | The reason cites an old illness, and the hospital diagnosis looks unrelated (AI judges how they relate; code applies the result) | 🟡 / 🟢 |
| R5 · Room-rent cut on everything | The cut is applied to the whole bill | 🟡 ask for an item-wise breakup (check the master circular wording before calling it 🟢) |
| R6 · Rejected for missing papers | The reason is "documents not submitted" | 🟡 ask them to list the papers and reopen the claim |
| R7 · Vague reason | No clause is cited, or the reason is generic | 🟡 ask for the specific clause in writing |
| R8 · Clear exclusion | The cited exclusion is quoted, and the diagnosis matches it | ⚪ looks valid |
| D1 · Deadlines | Company reply: about 2 weeks. Ombudsman: after 1 month with no reply or a rejection, within 1 year. Consumer Commission: within 2 years | Shown as dates |
| D2 · Where to go | The disputed amount is above ₹50 lakh | The Ombudsman isn't available; show the Consumer Commission |

**Verdict:** any 🟢 → Strong; otherwise any 🟡 → Worth appealing; otherwise ⚪ → Looks valid.

### Step 3: Explain and write (one Gemini call)
- **Input:** the extracted facts, the rule findings (with quotes), the chosen language and the level (company, Bima Bharosa or Ombudsman).
- **Output:** a 2-line plain meaning, up to 3 "why" points (each tied to a quote), and the letter.
- **Style rules in the prompt:**
  - About a 6th-grade reading level.
  - At most 15 words per sentence.
  - No new facts: only those in the given JSON.
  - The letter is polite and firm, and names the clause and the attached documents.

---

## 9. Data model (Supabase Postgres)

```
cases        id uuid PK, owner uuid (auth.uid), status text, language text,
             insurer text, policy_number text, claim_number text,
             claimed_amount int, approved_amount int, disputed_amount int,
             rejection_date date, verdict text, extracted jsonb,
             is_sample bool, created_at, updated_at
findings     id, case_id FK, rule text, strength text, title text,
             explanation text, quote text, source_doc text, page int
letters      id, case_id FK, level text, language text, body text, created_at
case_events  id, case_id FK, type text ('sent_to_company' | 'reply_received'
             | 'sent_to_irdai' | 'sent_to_ombudsman'), happened_on date
```
- Row-level security: `owner = auth.uid()` on every table. Sample cases are readable by everyone.
- **Storage:** a private `uploads/{case_id}/…` bucket. Files are deleted at the end of analysis, and a daily cleanup job catches anything left over.

---

## 10. Server functions (API)

| Method · path | Does |
|---|---|
| POST `/api/cases` | Creates an empty case; returns `case_id` and signed upload URLs |
| POST `/api/cases/:id/analyze` | Runs Extract → Rules → Verdict → Explain; saves; deletes the files |
| GET `/api/cases/:id` | The case with its findings and current letter |
| POST `/api/cases/:id/letter` | Makes a letter for `{ level, language }` |
| POST `/api/cases/:id/events` | "I sent it" / "they replied"; returns the next deadline |
| GET `/api/cases/:id/calendar.ics` | A calendar reminder for the next deadline |
| GET `/api/cases/:id/letter.pdf` | The letter as a PDF |
| GET `/api/samples/:slug` | Loads a demo case instantly (pre-computed) |
| GET `/api/cron/cleanup` | Daily: deletes leftover files and old anonymous cases |

---

## 11. Privacy and safety
- No sign-up. Anonymous session only.
- Files are deleted right after reading; only the extracted facts are kept, with Aadhaar and phone numbers masked.
- A "Delete this case" button on every case.
- A clear line on the upload page: *Don't upload Aadhaar or bank details.*
- Gemini free tier note: Google may use free-tier inputs to improve its products. The README says so, and the demo uses the made-up sample documents.
- Rate limit: 10 analyses per hour per session, which protects the free Gemini quota.
- One-line disclaimer: *ClaimBack is not a lawyer. It helps you understand and complain.*

---

## 12. Project structure

```
claimback/
  app/
    page.tsx                 Home
    check/page.tsx           Upload
    case/[id]/page.tsx       Result
    cases/page.tsx           My cases
    rights/page.tsx          Know your rights
    api/…                    routes in §10
  lib/
    gemini.ts                client + JSON schemas + prompts
    rules.ts                 R1–R8, D1–D2 (pure functions, unit-tested)
    letters.ts               letter templates per level
    links.ts                 official portals (one place to update)
    i18n/{en,kn,hi}.json     interface text
    supabase.ts
  samples/                   3 demo cases (made-up insurer)
  README.md                  problem, demo link, screenshots, how it works, stack
```

---

## 13. Build plan for today (deadline 8 PM IST)

| Time | Done when |
|---|---|
| Hour 1 | Repo, Next.js, Supabase tables and bucket, Gemini key working |
| Hours 2–3 | Upload → Extract → Rules → Result page works for one real PDF |
| Hour 4 | Appeal letter, official links, next step, the 3 sample cases |
| Hour 5 | Kannada and Hindi, read aloud, PDF, email and WhatsApp buttons |
| Hour 6 | "I sent it" tracker and calendar file, My cases, Rights page |
| Hour 7 | Phone-size polish, deploy on Vercel, README with screenshots |
| Before 7 PM | LinkedIn post (tag UDTech India, Hack2Skill, Google for Developers), submit |

**If behind schedule:** drop Priority 2 first, then the tracker. Never drop the sample cases, because judges need them.

---

## 14. Demo script (60 seconds)
1. "₹30,000 crore of health claims were rejected or cut last year. Most families never appeal."
2. Click **Try a sample case** → a green verdict appears in about 2 seconds.
3. Tap a reason → it shows the exact line in the policy.
4. Switch to ಕನ್ನಡ → tap 🔊.
5. Show the letter → **Email it** → show the ladder with official links.
6. "Free, no sign-up, files deleted after reading. Built with Gemini and Supabase."

---

## 15. Check before launch
- [ ] Confirm the exact proportionate-deduction rule in the IRDAI Health Master Circular (29 May 2024) before marking R5 as 🟢.
- [ ] Confirm the grievance reply time (sources say 14 or 15 days). The app shows "about 2 weeks".
- [ ] Confirm the e-Jagriti fees and the District Commission limit, or show them as "check on the portal".
- [ ] Open every official link once.
- [ ] Confirm the current free Gemini Flash model name in Google AI Studio.

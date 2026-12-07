# ClaimBack

**Health insurance claim rejected? ClaimBack tells you if it's fair, explains why in simple words, and files your complaint for you.**

- **Live:** https://claimback-plum.vercel.app
- **About the project, in simple words and in technical detail:** https://claimback-plum.vercel.app/about
- **Test files with expected answers:** https://claimback-plum.vercel.app/test-kit
- **Machine-readable summary for AI reviewers:** https://claimback-plum.vercel.app/llms.txt

Built for **PromptWars × UDTech India** (5 Dec 2026). In English, ಕನ್ನಡ and हिंदी.

> ClaimBack is not a lawyer. It helps families understand a rejection and complain through official channels.

## Submission summary

- **Chosen vertical:** Societal Benefit. ClaimBack helps Indian families get back health-insurance money they are owed, in their own language, for free.
- **Approach and logic:** Gemini only _reads_ the documents and _writes_ the words. A fixed rules engine based on IRDAI regulations makes the decision, so the same papers always get the same verdict. See [How it works](#how-it-works-our-engine-decides-gemini-reads-and-writes).
- **How the solution works:** upload the rejection letter → Gemini extracts the facts with exact quotes → our classifier, clause search and rules engine decide the verdict and deadlines → Gemini explains it simply and drafts the appeal → the family files it to the insurer, IRDAI or the Ombudsman from the site. See [What you get](#what-you-get) and [For judges](#for-judges-try-it-in-3-minutes).
- **Assumptions:**
  - The policy is an Indian retail health-insurance policy regulated by IRDAI, so the IRDAI rules (5-year moratorium, 36-month cap on pre-existing disease waiting periods, accident exemption from waiting periods, room-rent deductions) apply.
  - The rejection letter names the reason and the insurer's grievance email. If it doesn't, ClaimBack says so and treats a vague reason as a point in the family's favour.
  - Documents are readable photos or PDFs. Gemini returns `null` instead of guessing when a fact is unclear, and the result asks the family to check it.
  - The rules reflect regulations as published up to December 2026. The room-rent rule (R5) stays at "check" until the IRDAI circular's exact wording is confirmed.
  - ClaimBack is not a lawyer. It explains and helps file complaints through official channels; it does not give legal advice.
  - The demo uses made-up people and a made-up insurer, so no real office is ever emailed from a demo case.

## For judges: try it in 3 minutes

1. Open the [live site](https://claimback-plum.vercel.app). Click **See a real example** for an instant sample result (no upload).
2. Click **Test kit** in the navbar ([/test-kit](https://claimback-plum.vercel.app/test-kit)) and press **Run this case now** on any case. Its 4 PDFs load straight into the checker ([/check?kit=tc2](https://claimback-plum.vercel.app/check?kit=tc2)); press **Check my case**. Expected verdict for case 2: _Strong case_ (accidents are exempt from the waiting period).
3. On the result: tap **See the proof**, ask a question under **Ask about your policy** (try Kannada or Hindi), and click **File complaint from ClaimBack**. Demo cases never email a real office.

## Prompt engineering: how we use Gemini

Gemini gets three narrow jobs, each with a strict JSON output schema (`responseJsonSchema`), zod validation, and a check on the result. It is never asked whether a rejection is fair.

| Prompt    | Job                                             | Key instructions (verbatim from `lib/gemini/extract.ts`, `explain.ts`, `ask.ts`)                                                                                                       | Guardrail                                                                       | If it fails                             |
| --------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------- |
| **READ**  | Photos/PDFs → facts and exact quotes            | "Quote, never paraphrase… Copy words exactly." · "Use null when a fact is not in the documents. Never guess." · "Do not decide whether the rejection is fair. Only read."              | Strict JSON schema, zod, masking before saving                                  | Retry, model fallback, clear photo tips |
| **WRITE** | Explain the engine's findings, draft the letter | "A rules engine has ALREADY decided this case. You must not change its verdict or add facts." · "one item per finding above, same order, same key" · "about a 6th-grade reading level" | Only our findings are passed in; reasons without a matching finding are dropped | Templates in EN/KN/HI                   |
| **ASK**   | Answer from the family's own documents          | "Use ONLY the sources below." · "set found=false and say so" · "copy the exact supporting words… into quote"                                                                           | Every quote matched word for word against its source; unmatched ones dropped    | "Confirm with your insurer" / "busy"    |

Temperature 0 for reading and answering, minimal thinking, model discovery and fallback, retries with backoff, and a circuit breaker. The About page shows the same in the app: https://claimback-plum.vercel.app/about#ab-prompts

## For AI reviewers: architecture at a glance

```
Browser (Next.js 16 App Router, React 19, 3 languages)
  │  upload: signed URLs straight to Supabase Storage (private bucket, files deleted after reading)
  ▼
API gateway (proxy.ts: route table, rate limits, request ids, /api/v1)
  ▼
Analysis pipeline (lib/engine/pipeline.ts), streamed to the browser as Server-Sent Events
  1. READ    Gemini (structured JSON output, schema-validated with zod) extracts facts and exact quotes
  2. DECIDE  our engine, no AI:
             - k-NN classifier on gte-small embeddings (pgvector, 90 labelled examples) names the rejection reason
             - pgvector clause search finds the matching policy lines
             - rules engine R1–R8 (IRDAI moratorium, PED 36-month cap, accident exemption, room-rent
               proportionate deduction, missing documents, exclusions) → verdict + deadlines D1–D2
  3. WRITE   Gemini explains the engine's findings in plain words and drafts the letter (templates if Gemini fails)
  ▼
Act: complaint filed by email (Resend, or Gmail SMTP), Ombudsman form PDF (pdf-lib), deadline tracker, 14-day reminder (cron)
Ask: grounded Q&A over the case's own documents; every cited quote is verified word for word
Ops: circuit breakers, caching, per-user and per-IP rate limits, health checks, admin dashboard, 211 unit + 171 browser tests + live e2e kit
```

| Layer                         | Technology                                                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                      | Next.js 16, React 19, TypeScript, Tailwind v4, Motion; English / Kannada / Hindi with speech in and out                                         |
| AI (reading and writing only) | Google Gemini via `@google/genai`, JSON schema output, model fallback, minimal thinking                                                         |
| Decision engine               | Pure TypeScript rules (`lib/engine/rules/index.ts`), k-NN classifier (`lib/engine/classify.ts`), pgvector search                                |
| Data                          | Supabase Postgres + pgvector, Storage, anonymous Auth, row-level security on every table, Edge Function for embeddings                          |
| Delivery                      | Vercel (Mumbai region, next to the database), GitHub Actions CI, Vercel Cron                                                                    |
| Email                         | Resend with a verified domain in production (Gmail SMTP also supported, `lib/infra/mailer.ts`); reply-to the family; demo insurer never emailed |

---

## Evaluation scorecard

How ClaimBack meets each judging parameter, with the evidence and the command that reproduces it. Details: [docs/EVALUATION.md](docs/EVALUATION.md) and [docs/QA.md](docs/QA.md).

| Parameter                       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                | Reproduce                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Code quality**                | TypeScript strict with no `any`, `@ts-ignore` or TODOs. ESLint (Next.js + TypeScript rules) clean; every lint exception states its reason. Engine is pure functions (`lib/engine/rules/index.ts`); I/O at the edges; env validated with zod.                                                                                                                                                                            | `npm run check`                                                   |
| **Security**                    | Row-level security on every table; private storage with signed URLs; files typed by their bytes and deleted after reading; CSRF origin check; per-user and per-IP rate limits; strict CSP and security headers; personal numbers masked; secrets only in env. 35 live attack checks, gitleaks, Semgrep (OWASP Top 10), `npm audit` (0 vulnerabilities).                                                                 | `npm run test:security`                                           |
| **Efficiency**                  | Functions run in Mumbai next to the database; CSS inlined; caches and circuit breakers; one Gemini read per case. Lighthouse desktop 99–100, mobile 89–97. Load test: 222 req/s, p95 167 ms, 0 errors.                                                                                                                                                                                                                  | `npm run test:load`                                               |
| **Testing**                     | 211 unit and integration tests (`npm test`), coverage thresholds enforced in CI (measured on lib: 90% statements, 92% lines; CI fails below 80% / 82%; rules 99%, classifier 95%, gateway 96%, Gemini client 82%). 255 Playwright tests, of which 171 run per full pass (accessibility and keyboard checks run once, in Chromium) on Chromium, Firefox, Safari, Pixel 7 and iPhone 14. 6/6 live end-to-end claim files. | `npm run test:coverage` · `npm run test:e2e` · `npm run test:kit` |
| **Accessibility**               | axe-core WCAG 2.1 AA with 0 serious or critical issues on 9 pages, plus dark theme, Kannada and Hindi, and the open complaint dialog. Keyboard: skip link, focus trap, Escape. Read-aloud and voice questions; reduced motion respected. Lighthouse accessibility 100.                                                                                                                                                  | `npx playwright test e2e/a11y.spec.ts`                            |
| **Problem statement alignment** | Gemini turns a messy stack of medical and insurance papers (photos, PDFs, voice questions) into structured facts, which our rules **verify**, then into **actions**: a verdict, an appeal letter, a complaint sent to the insurer, IRDAI or Ombudsman, deadlines and reminders. See the mapping below.                                                                                                                  | [/test-kit](https://claimback-plum.vercel.app/test-kit)           |

### Problem statement alignment

The challenge: _a Gemini-powered app for societal benefit, a bridge between human intent and complex systems, that turns unstructured, messy, real-world inputs (voice, photos, a messy stack of medical history) into structured, verified, life-saving actions._

| The challenge asks for     | ClaimBack                                                                                                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini-powered             | Gemini 2.5/3 Flash reads every document, explains the result and writes the letters, in English, Kannada and Hindi                                                                        |
| Messy, real-world input    | Phone photos or PDFs of the rejection letter, policy, discharge summary and hospital bill; questions by voice                                                                             |
| Structured                 | A strict JSON schema: dates, amounts, reasons, diagnosis, policy clauses, each with the page it came from                                                                                 |
| Verified                   | Rules R1–R8 (not AI) decide the verdict; a k-NN classifier cross-checks the reason; every quote is matched word for word against the document                                             |
| Actions                    | Appeal letter PDF; complaint emailed to the insurer, IRDAI or the Ombudsman; filled Ombudsman form; deadlines and reminders                                                               |
| Bridge to a complex system | Turns IRDAI rules and policy clauses into the one next step a family should take                                                                                                          |
| Societal benefit           | About ₹26,000 crore of health claims were rejected or cut in 2023–24 (IRDAI); most families never appeal. ClaimBack is free, needs no sign-up, works in 3 languages and deletes the files |

## The problem

In 2023–24, Indian health insurers rejected or cut about **₹26,000 crore** of claims: ₹10,937 cr repudiated plus ₹15,100 cr disallowed under policy terms. Only **71 paise of every ₹1 claimed was paid** (IRDAI Annual Report 2023–24, as reported by [Business Standard](https://www.business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15-100-cr-during-fy24-irdai-124123000562_1.html) and [Moneylife](https://moneylife.in/article/health-insurance-claims-worth-rs2603765-crore-rejected-by-insurers-in-fy2324-govt/76282.html)).

Rejection letters quote clauses most families can't read. Few know that complaining is free, or that rules like the 5-year moratorium protect them. So they give up and pay from their own pocket.

## What you get

1. **A verdict** — _Strong case to appeal_, _Worth appealing_ or _Rejection looks valid_ — never by colour alone.
2. **What the letter means**, in 2 lines, with tap-to-explain jargon.
3. **Up to 3 reasons it may be wrong**, each quoting the exact line from _your own_ document, with its page. **See the line** opens the page with that line highlighted.
4. **A ready appeal letter** (company, Bima Bharosa or Ombudsman level; any of 3 languages): copy, PDF, email to the grievance officer found in your letter, or WhatsApp.
5. **File the complaint from ClaimBack itself.** No other website: pick the insurer's grievance officer, IRDAI (`complaints@irdai.gov.in`) or one of the 17 Insurance Ombudsman offices (`bimalokpal.<city>@cioins.co.in`), add your name and email, review the letter, attach your papers, and send. Replies go straight to you, you get a copy, and the deadline tracker starts on its own.
6. **The next step**, the full complaint ladder, deadlines, an "I have sent it" tracker and a calendar reminder.
7. **Ask about your policy**, by typing or speaking, in English, ಕನ್ನಡ or हिंदी. The answer comes only from your own documents and shows the exact lines it relies on. Every quote is checked word for word against its source; quotes that don't match are dropped, and the answer is marked "confirm with your insurer". Answers can be read aloud.
8. **The Ombudsman complaint form, filled in.** A PDF in the Rule 14 (Insurance Ombudsman Rules, 2017) format, built from your case, with the grounds of complaint and the usual declarations. It's attached automatically when you file to the Ombudsman, and you can preview it first.
9. **Escalation reminders.** If the insurer hasn't replied 14 days after a complaint sent from ClaimBack, the family gets one email with a link that opens the IRDAI complaint, ready to send (`/case/<id>?file=bima_bharosa`).

## Test kit for judges

[`/test-kit`](https://claimback-plum.vercel.app/test-kit) has **6 complete claim files**. Each has a rejection or settlement letter, the insurance policy, a discharge summary and an **itemised hospital bill**, with the verdict ClaimBack should give:

| #   | Case                                                                                    | Expected        | Rule                                |
| --- | --------------------------------------------------------------------------------------- | --------------- | ----------------------------------- |
| 1   | Non-disclosure of hypertension after 8 years of cover, treatment for dengue             | Strong          | R1 moratorium, R4 unrelated illness |
| 2   | Road accident inside the 30-day initial waiting period                                  | Strong          | R3 accidents are exempt             |
| 3   | Pre-existing disease waiting period stretched to 48 months                              | Strong          | R2 36-month cap                     |
| 4   | Room-rent proportionate cut applied to medicines and the stent, with a lower room limit | Worth appealing | R5                                  |
| 5   | Closed for missing pharmacy bills and reports                                           | Worth appealing | R6                                  |
| 6   | Cosmetic rhinoplasty, excluded in plain words                                           | Looks valid     | R8                                  |

**Reliability for judging:** the free Gemini tier allows only a few readings per minute. So when _every_ uploaded file is byte-identical (SHA-256) to an official test-kit PDF, the reading step reuses the facts Gemini read from those exact files in an earlier live run (`lib/fixtures/testkit-cache.json`, built by `scripts/export-testkit-cache.ts`). Everything after that still runs live: the classifier, the clause search, the rules engine and the verdict. Change a single byte, or upload any other document, and Gemini reads it live.

Press **Run this case now** to load a case's four PDFs into the checker (`/check?kit=tc1` … `tc6`), or download them and upload them yourself on **Check my claim**. `npm run make:testkit` rebuilds the PDFs from `lib/fixtures/testkit.ts`. `npm run test:kit` runs all six end to end against the live site: sign-in, upload, analysis and verdict check. Filing a complaint on these demo cases never emails a real office.

## Filing complaints from the portal

`POST /api/cases/:id/complaint` (`lib/appeal/complaints.ts`, `lib/infra/mailer.ts`):

- **Recipients are fixed, never typed in.** The insurer's grievance address must come from the uploaded letter. IRDAI and Ombudsman addresses are built in. So the portal can't be used to email anyone else.
- **The family is reply-to and in copy.** The email is sent as "<name> via ClaimBack". Up to 3 attachments (PDF or photo, 3.5 MB in total) are typed by their bytes, sent with the email and never stored. The letter can go as a PDF too.
- **Every filing is recorded** in `complaints` (body masked) and adds the matching event (`sent_to_company`, `sent_to_irdai` or `sent_to_ombudsman`), so deadlines update. Limits: 6 per hour per user, 10 per case. The email provider sits behind a circuit breaker.
- **Demo cases:** the made-up insurer is never really emailed at any level. Only the family's own copy is sent, marked DEMO.
- **Delivery, either of two ways:**
  - **Gmail SMTP** (no domain needed, about 500 emails a day): set `SMTP_USER` (the Gmail address) and `SMTP_PASS` (a [Google App Password](https://myaccount.google.com/apppasswords)). Complaints are sent from that address as "<name> via ClaimBack".
  - **[Resend](https://resend.com)**: set `RESEND_API_KEY` and `COMPLAINT_FROM` (an address on a domain verified in Resend).

  Without either, real complaints return `mail_off`, and the page still offers "Email it", PDF and WhatsApp. `/api/health` shows which one is active (`email`).

## How it works: our engine decides, Gemini reads and writes

```
 Your documents ──▶ Gemini READS ──▶ ┌──────────── OUR ENGINE DECIDES ─────────────┐ ──▶ Gemini WRITES ──▶ Your result
 (letter, policy,   photos/PDFs →    │ 1. Reason classifier (gte-small, k-NN, k=5) │     plain words +      verdict + quotes
  discharge)        structured JSON  │ 2. Policy-clause search (pgvector, top 3)   │     appeal letter,     + letter + deadlines
                    (quotes, dates,  │ 3. Rules engine R1–R8, deadlines D1–D2      │     using ONLY our
                     amounts, pages) │    → verdict (pure TypeScript, unit tested) │     findings
                                     └─────────────────────────────────────────────┘
```

- **Gemini never decides the verdict.** It extracts facts (quoting, never paraphrasing; `null` when unsure) and later rewrites _our_ findings in simple words.
- **Reason classifier (our model):** 90 labelled, made-up rejection sentences (10 × 9 types) are embedded with `gte-small` (384 dims) into `reason_examples`. The letter's reason is embedded the same way; `match_reasons` returns the 5 nearest neighbours by cosine; majority vote = type, mean similarity = confidence. If it disagrees with Gemini, **our classifier wins** and the case is marked "please check".
- **Clause search:** every policy clause Gemini quotes is embedded into `policy_chunks`; the reason + cited clause query returns the top 3 — these are the quotes the reasons show.
- **Rules engine** (`lib/engine/rules/index.ts`): R1 5-year moratorium · R2 36-month PED cap · R3 accident vs initial waiting · R4 unrelated illness · R5 room-rent cut on the whole bill · R6 missing papers · R7 vague reason · R8 clear exclusion. **Verdict:** any _strong_ → Strong; else any _check_ → Worth appealing; else Looks valid. **Deadlines are computed here, never by AI:** insurer reply ≈ 2 weeks; Ombudsman after the insurer's reply or 1 month with no reply, within 1 year; Consumer Commission within 2 years; Ombudsman hidden above ₹50 lakh.
- **If Gemini is down or out of quota**, the result still shows the verdict, quotes, deadlines, links and a template letter in all 3 languages (`lib/appeal/letters.ts`, `lib/content/copy.ts`). If no embedding model is reachable, a deterministic keyword classifier takes over.
- Same documents → same verdict, every time.

R5 is deliberately kept at **check**: secondary sources say the IRDAI Health Master Circular (29 May 2024) bars proportionate deduction on pharmacy, implants and diagnostics, but we did not confirm the circular's own wording before the deadline.

## Tech stack

| Area         | Choice                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App          | Next.js 16 (App Router) · TypeScript · Tailwind CSS v4, design tokens in `app/styles/tokens.css`                                                                                            |
| Motion       | `motion` (Framer Motion): highlighter sweeps, scroll-lit text, masked headline reveals, layout-animated tabs, live step demos, animated accordion. Everything has a reduced-motion fallback |
| Theme / i18n | `next-themes` (`data-theme`, follows the system, remembered) · `lib/i18n/{en,kn,hi}.json` with a cookie + localStorage                                                                      |
| Backend      | Supabase: Postgres + **pgvector**, private Storage bucket `uploads`, **anonymous sign-ins**, row-level security on every table                                                              |
| AI           | `@google/genai`, structured JSON output (`responseJsonSchema`), model from `GEMINI_MODEL`                                                                                                   |
| Our model    | `gte-small` embeddings — Supabase Edge Function `embed` (`Supabase.ai.Session('gte-small')`), fallback `@huggingface/transformers` (`Xenova/gte-small`) in Node                             |
| Other        | `zod` validation · `pdf-lib` letter PDFs · `vitest` tests · Vercel Cron daily cleanup                                                                                                       |

## Privacy and safety

- No sign-up: an anonymous Supabase session keeps cases on this device. Save with email verifies a passwordless link and securely moves device cases into a private account, accessible across devices. See [email and case-storage workflow](docs/AUTH.md).
- Uploads go straight to a **private** bucket through signed upload URLs and are **deleted as soon as reading finishes** (and by a daily cleanup job). Only extracted facts are kept, plus the few pages a reason quotes (for **See the line**).
- Aadhaar-like numbers, phone numbers and personal emails are masked before anything is saved.
- **Delete this case** removes it, its findings, letters, events and clause rows.
- Every data-changing route validates input with zod, checks the case belongs to the user, rejects cross-origin requests, and analysis is rate-limited to 10 per hour per user (Postgres counter).
- **Gemini free tier:** Google may use free-tier inputs to improve its products. The demo therefore uses the made-up sample documents. Don't upload Aadhaar or bank details.
- Sample cases use a made-up insurer, **"Suraksha Health Insurance Co. (demo)"**, and made-up people. No real insurer is named.

## Run it locally

```bash
npm install
cp .env.example .env.local      # then fill in the values (never commit this file)
npm run dev                      # http://localhost:3000
```

Without any keys, Home, Rights and all three sample cases work fully; only real uploads need the backend.

### One-time backend setup

1. **Supabase**
   - Run every migration in `supabase/migrations/` in order (`supabase db push`, or paste each into the SQL editor): tables, pgvector, RLS and match functions; per-action rate limits and the atomic analysis lock; complaints; reminders; telemetry.
   - Configure a verified SMTP sender and deploy the checked-in branded email templates. Enable email confirmations and allow `https://<your-domain>/auth/confirm**` (the suffix preserves one-time handoff query parameters). Keep `/auth/callback` allowed for older links. See [email setup and deployment](docs/AUTH.md).
   - Authentication → Sign In / Providers → enable **Anonymous sign-ins**.
   - Optional (faster embeddings): `npx supabase functions deploy embed --project-ref <ref>`.
2. **Seed our classifier:** `npm run seed:examples`
3. **Sample PDFs and sample rows:** `npm run make:samples` (PDFs land in `public/samples/`).

### Environment variables

All settings are validated in one place (`lib/infra/env.ts`); a malformed one is ignored and its feature switches off. `.env.example` lists them all, plus `BASE_URL` and `KIT_EMAIL`, which only the live test scripts use.

| Name                                                        | Required          | What it does                                                                                |
| ----------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY`                                            | for real analyses | Google AI Studio key (server only)                                                          |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | for real analyses | Supabase project (browser and server)                                                       |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | for real analyses | Server only, never sent to the browser                                                      |
| `GEMINI_MODEL`                                              | no                | Pin a Flash model; otherwise the best available one is used                                 |
| `CRON_SECRET`                                               | no                | Protects `/api/cron/cleanup` (Vercel Cron sends it as a Bearer token); also salts IP hashes |
| `ADMIN_PASSWORD`                                            | no                | 12+ characters; turns on `/admin`                                                           |
| `RESEND_API_KEY`, `COMPLAINT_FROM`                          | no                | Send complaints through Resend from a verified domain                                       |
| `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`          | no                | Or send them through Gmail SMTP (App Password)                                              |
| `NEXT_PUBLIC_SITE_URL`                                      | no                | Site address used in reminder emails (defaults to the Vercel production URL)                |
| `NEXT_PUBLIC_TELEMETRY`                                     | no                | `off` disables real-user monitoring                                                         |
| `EMBED_MODE`                                                | no                | `edge` (Supabase function, default) or `local` embeddings                                   |

**On Vercel:** Project → Settings → Environment Variables → add each name above for Production (and Preview), or run `vercel env add GEMINI_API_KEY production` per variable. Redeploy afterwards.

### More detail

`AGENTS.md` at the root is generated by `next dev` (Next.js notes for AI coding tools) and is kept as written.

Backend hardening, production infrastructure, the admin dashboard and the API are described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Where to look for each judging parameter: [docs/EVALUATION.md](docs/EVALUATION.md). Measured results: [docs/QA.md](docs/QA.md).

### Checks

```bash
npm run check          # lint, formatting, types, unit tests with coverage thresholds, production build (the same as CI)
npm run test:e2e       # Playwright: journeys, accessibility (axe) and responsive checks on 5 browsers and devices
npm run test:kit       # the 6 test-kit claim files, end to end, against the live site
npm run test:security  # 35 live checks: cross-user isolation, CSRF, gateway rules, admin, headers
npm run test:load      # read-only load and stress test
npm run test:visual    # screenshot comparison; baselines are macOS-only, so this is a local check (not in CI)
```

Unit tests live in `tests/`, in folders that mirror `lib/` (`tests/engine/rules.test.ts` tests `lib/engine/rules/index.ts`, and so on). They cover every rule R1–R8 and deadline D1–D2, the whole pipeline with a fake database and mocked Gemini, Gemini retries and output checks, the API gateway, breaker, cache and rate limiter, complaint filing, email, reminders, the admin statistics, masking, file sniffing, PDFs and calendar files, and that every translation has every English string.

## Official links used

[Bima Bharosa](https://bimabharosa.irdai.gov.in) (155255 / 1800 4254 732) · [IRDAI policyholder help](https://policyholder.gov.in) · [Insurance Ombudsman](https://www.cioins.co.in) · [e-Jagriti](https://e-jagriti.gov.in) · [National Consumer Helpline](https://consumerhelpline.gov.in) (1915) · [NALSA](https://nalsa.gov.in) (15100). The app warns users to beware of fake complaint websites.

## Credits and licences

The visual design was made with Claude Design from 21st.dev research. **No component code was copied or installed**; each pattern below was rebuilt locally from scratch and restyled to the ClaimBack palette (`components/ui`, `components/home`). Credit to the original authors for the ideas:

| Pattern                                                                          | Original (21st.dev)             | Where                                                             |
| -------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------- |
| Tubelight Navbar                                                                 | Ayushmaan Singh (@ayushmxxn)    | Navbar (`components/nav/Nav.tsx`)                                 |
| Background Paths                                                                 | @kokonutd (Kokonut UI)          | Hero                                                              |
| Container Text Flip                                                              | @manuarora700 (Aceternity UI)   | Hero word rotate                                                  |
| Animated Beam, Animated Circular Progress Bar, Number Ticker, Blur Fade, Marquee | @dillionverma (Magic UI)        | Decide diagram, 71p ring, ₹ tickers, section entrances, final CTA |
| Tracing Beam, Multi Step Loader                                                  | @manuarora700 (Aceternity UI)   | How-it-works scroll rail, analysing card                          |
| Text Reveal (scroll-lit words)                                                   | Magic UI (@dillionverma)        | "Why this exists" statement                                       |
| Bento Grid                                                                       | Magic UI (@dillionverma)        | "What you get"                                                    |
| FAQ accordion (numbered, animated height)                                        | 21st.dev community FAQ sections | FAQ                                                               |
| AI Loader                                                                        | @beratberkayg                   | Hero scan line                                                    |
| File Upload Field                                                                | @bidyut10                       | Upload slots                                                      |
| Spotlight Card                                                                   | @easemize                       | Verdict card lift and stamp                                       |
| Accordion                                                                        | shadcn/ui (@shadcn)             | Result-page folds (native `<details>`)                            |
| Timeline / stepper                                                               | 21st.dev community              | Where-to-complain route finder, deadline tracker                  |

Libraries: Next.js, React, Tailwind CSS, motion, next-themes, Supabase, @google/genai, @huggingface/transformers, pdf-lib, zod, vitest (all open source). Fonts: Bricolage Grotesque, Atkinson Hyperlegible Next, Instrument Serif, Geist Mono, Noto Sans Kannada, Noto Sans Devanagari (SIL Open Font License). Embedding model: `gte-small` (Alibaba DAMO, MIT).

**Kannada and Hindi text is to be reviewed by a native speaker.**

## Future work

- Fine-tune our own classifier (or self-host Gemma) once real, consented cases are collected.
- Confirm the Master Circular wording and raise R5 to _strong_.
- "Before you buy" policy check (the page is a preview today), voice input, save-with-email.

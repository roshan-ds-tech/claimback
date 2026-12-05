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
- **Approach and logic:** Gemini only *reads* the documents and *writes* the words. A fixed rules engine based on IRDAI regulations makes the decision, so the same papers always get the same verdict. See [How it works](#how-it-works--our-engine-decides-gemini-reads-and-writes).
- **How the solution works:** upload the rejection letter → Gemini extracts the facts with exact quotes → our classifier, clause search and rules engine decide the verdict and deadlines → Gemini explains it simply and drafts the appeal → the family files it to the insurer, IRDAI or the Ombudsman from the site. See [In one minute](#in-one-minute) and [For judges](#for-judges-try-it-in-3-minutes).
- **Assumptions:**
  - The policy is an Indian retail health-insurance policy regulated by IRDAI, so the IRDAI rules (5-year moratorium, 36-month cap on pre-existing disease waiting periods, accident exemption from waiting periods, room-rent deductions) apply.
  - The rejection letter names the reason and the insurer's grievance email. If it doesn't, ClaimBack says so and treats a vague reason as a point in the family's favour.
  - Documents are readable photos or PDFs. Gemini returns `null` instead of guessing when a fact is unclear, and the result asks the family to check it.
  - The rules reflect regulations as published up to December 2026. The room-rent rule (R5) stays at "check" until the IRDAI circular's exact wording is confirmed.
  - ClaimBack is not a lawyer. It explains and helps file complaints through official channels; it does not give legal advice.
  - The demo uses made-up people and a made-up insurer, so no real office is ever emailed from a demo case.

## In one minute

**Who it's for:** Indian families whose health-insurance claim was rejected or cut.

**The problem:** insurers rejected or cut about ₹26,000 crore of health claims in 2023–24. Rejection letters are full of clauses people can't read, so most families never appeal, even when the law is on their side.

**What ClaimBack does, in 3 steps:**
1. **Upload** the rejection letter (a phone photo works), plus the policy, discharge summary and hospital bill if you have them.
2. **Get a verdict** in about 30 seconds: *Strong case*, *Worth appealing* or *Looks valid*. Each reason quotes the exact line and page from your own papers.
3. **Act on it without leaving the site:** a ready appeal letter, filed by email to the insurer, IRDAI or the Insurance Ombudsman. Then deadline tracking, reminders and a pre-filled Ombudsman form.

**Why you can trust the verdict:** AI only *reads* the documents and *writes* the words. The verdict comes from fixed rules based on IRDAI regulations, which give the same answer for the same papers every time. AI never decides.

## For judges: try it in 3 minutes

1. Open the [live site](https://claimback-plum.vercel.app). Click **See a real example** for an instant sample result (no upload).
2. Click **Test kit** in the navbar ([/test-kit](https://claimback-plum.vercel.app/test-kit)) and press **Run this case now** on any case. Its 4 PDFs load straight into the checker ([/check?kit=tc2](https://claimback-plum.vercel.app/check?kit=tc2)); press **Check my case**. Expected verdict for case 2: *Strong case* (accidents are exempt from the waiting period).
3. On the result: tap **See the proof**, ask a question under **Ask about your policy** (try Kannada or Hindi), and click **File complaint from ClaimBack**. Demo cases never email a real office.

## Prompt engineering: how we use Gemini

Gemini gets three narrow jobs, each with a strict JSON output schema (`responseJsonSchema`), zod validation, and a check on the result. It is never asked whether a rejection is fair.

| Prompt | Job | Key instructions (verbatim from `lib/gemini.ts`) | Guardrail | If it fails |
|---|---|---|---|---|
| **READ** | Photos/PDFs → facts and exact quotes | "Quote, never paraphrase… Copy words exactly." · "Use null when a fact is not in the documents. Never guess." · "Do not decide whether the rejection is fair. Only read." | Strict JSON schema, zod, masking before saving | Retry, model fallback, clear photo tips |
| **WRITE** | Explain the engine's findings, draft the letter | "A rules engine has ALREADY decided this case. You must not change its verdict or add facts." · "one item per finding above, same order, same key" · "about a 6th-grade reading level" | Only our findings are passed in; reasons without a matching finding are dropped | Templates in EN/KN/HI |
| **ASK** | Answer from the family's own documents | "Use ONLY the sources below." · "set found=false and say so" · "copy the exact supporting words… into quote" | Every quote matched word for word against its source; unmatched ones dropped | "Confirm with your insurer" / "busy" |

Temperature 0 for reading and answering, minimal thinking, model discovery and fallback, retries with backoff, and a circuit breaker. The About page shows the same in the app: https://claimback-plum.vercel.app/about#ab-prompts

## For AI reviewers: architecture at a glance

```
Browser (Next.js 16 App Router, React 19, 3 languages)
  │  upload: signed URLs straight to Supabase Storage (private bucket, files deleted after reading)
  ▼
API gateway (proxy.ts: route table, rate limits, request ids, /api/v1)
  ▼
Analysis pipeline (lib/pipeline.ts), streamed to the browser as Server-Sent Events
  1. READ    Gemini (structured JSON output, schema-validated with zod) extracts facts and exact quotes
  2. DECIDE  our engine, no AI:
             - k-NN classifier on gte-small embeddings (pgvector, 90 labelled examples) names the rejection reason
             - pgvector clause search finds the matching policy lines
             - rules engine R1–R8 (IRDAI moratorium, PED 36-month cap, accident exemption, room-rent
               proportionate deduction, missing documents, exclusions) → verdict + deadlines D1–D2
  3. WRITE   Gemini explains the engine's findings in plain words and drafts the letter (templates if Gemini fails)
  ▼
Act: complaint filed by email (Resend), Ombudsman form PDF (pdf-lib), deadline tracker, 14-day reminder (cron)
Ask: grounded Q&A over the case's own documents; every cited quote is verified word for word
Ops: circuit breakers, caching, per-user and per-IP rate limits, health checks, admin dashboard, 118 unit + 132 browser tests + live e2e kit
```

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind v4, Motion; English / Kannada / Hindi with speech in and out |
| AI (reading and writing only) | Google Gemini via `@google/genai`, JSON schema output, model fallback, minimal thinking |
| Decision engine | Pure TypeScript rules (`lib/rules.ts`), k-NN classifier (`lib/classify.ts`), pgvector search |
| Data | Supabase Postgres + pgvector, Storage, anonymous Auth, row-level security on every table, Edge Function for embeddings |
| Delivery | Vercel (Mumbai region, next to the database), GitHub Actions CI, Vercel Cron |
| Email | Resend (verified domain), reply-to the family, demo insurer never emailed |

---

## Evaluation scorecard

How ClaimBack meets each judging parameter, with the evidence and the command that reproduces it. Details: [docs/EVALUATION.md](docs/EVALUATION.md) and [docs/QA.md](docs/QA.md).

| Parameter | Evidence | Reproduce |
|---|---|---|
| **Code quality** | TypeScript strict with no `any`, `@ts-ignore` or TODOs. ESLint (Next.js + TypeScript rules) clean; every lint exception states its reason. Engine is pure functions (`lib/rules.ts`); I/O at the edges; env validated with zod. | `npm run check` |
| **Security** | Row-level security on every table; private storage with signed URLs; files typed by their bytes and deleted after reading; CSRF origin check; per-user and per-IP rate limits; strict CSP and security headers; personal numbers masked; secrets only in env. 35 live attack checks, gitleaks, Semgrep (OWASP Top 10), `npm audit` (0 vulnerabilities), Dependabot. | `npm run test:security` |
| **Efficiency** | Functions run in Mumbai next to the database; CSS inlined; caches and circuit breakers; one Gemini read per case. Lighthouse desktop 99–100, mobile 89–97. Load test: 222 req/s, p95 167 ms, 0 errors. | `npm run test:load` |
| **Testing** | 118 unit and integration tests, coverage thresholds enforced in CI (lib: 73% statements, 75% lines; rules 91%, classifier 95%, Gemini wrapper 81%). 132 Playwright browser tests on Chromium, Firefox, Safari, Pixel 7 and iPhone 14. 6/6 live end-to-end claim files. | `npm run test:coverage` · `npm run test:e2e` · `npm run test:kit` |
| **Accessibility** | axe-core WCAG 2.1 AA with 0 serious or critical issues on 9 pages, plus dark theme, Kannada and Hindi, and the open complaint dialog. Keyboard: skip link, focus trap, Escape. Read-aloud and voice questions; reduced motion respected. Lighthouse accessibility 100. | `npx playwright test e2e/a11y.spec.ts` |
| **Problem statement alignment** | Gemini turns a messy stack of medical and insurance papers (photos, PDFs, voice questions) into structured facts, which our rules **verify**, then into **actions**: a verdict, an appeal letter, a complaint sent to the insurer, IRDAI or Ombudsman, deadlines and reminders. See the mapping below. | [/test-kit](https://claimback-plum.vercel.app/test-kit) |

### Problem statement alignment

The challenge: *a Gemini-powered app for societal benefit, a bridge between human intent and complex systems, that turns unstructured, messy, real-world inputs (voice, photos, a messy stack of medical history) into structured, verified, life-saving actions.*

| The challenge asks for | ClaimBack |
|---|---|
| Gemini-powered | Gemini 2.5/3 Flash reads every document, explains the result and writes the letters, in English, Kannada and Hindi |
| Messy, real-world input | Phone photos or PDFs of the rejection letter, policy, discharge summary and hospital bill; questions by voice |
| Structured | A strict JSON schema: dates, amounts, reasons, diagnosis, policy clauses, each with the page it came from |
| Verified | Rules R1–R8 (not AI) decide the verdict; a k-NN classifier cross-checks the reason; every quote is matched word for word against the document |
| Actions | Appeal letter PDF; complaint emailed to the insurer, IRDAI or the Ombudsman; filled Ombudsman form; deadlines and reminders |
| Bridge to a complex system | Turns IRDAI rules and policy clauses into the one next step a family should take |
| Societal benefit | About ₹26,000 crore of health claims were rejected or cut in 2023–24 (IRDAI); most families never appeal. ClaimBack is free, needs no sign-up, works in 3 languages and deletes the files |

## The problem

In 2023–24, Indian health insurers rejected or cut about **₹26,000 crore** of claims: ₹10,937 cr repudiated plus ₹15,100 cr disallowed under policy terms. Only **71 paise of every ₹1 claimed was paid** (IRDAI Annual Report 2023–24, as reported by [Business Standard](https://www.business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15-100-cr-during-fy24-irdai-124123000562_1.html) and [Moneylife](https://moneylife.in/article/health-insurance-claims-worth-rs2603765-crore-rejected-by-insurers-in-fy2324-govt/76282.html)).

Rejection letters quote clauses most families can't read. Few know that complaining is free, or that rules like the 5-year moratorium protect them. So they give up and pay from their own pocket.

## What you get

1. **A verdict** — *Strong case to appeal*, *Worth appealing* or *Rejection looks valid* — never by colour alone.
2. **What the letter means**, in 2 lines, with tap-to-explain jargon.
3. **Up to 3 reasons it may be wrong**, each quoting the exact line from *your own* document, with its page. **See the line** opens the page with that line highlighted.
4. **A ready appeal letter** (company, Bima Bharosa or Ombudsman level; any of 3 languages): copy, PDF, email to the grievance officer found in your letter, or WhatsApp.
5. **File the complaint from ClaimBack itself.** No other website: pick the insurer's grievance officer, IRDAI (`complaints@irdai.gov.in`) or one of the 17 Insurance Ombudsman offices (`bimalokpal.<city>@cioins.co.in`), add your name and email, review the letter, attach your papers, and send. Replies go straight to you, you get a copy, and the deadline tracker starts on its own.
6. **The next step**, the full complaint ladder, deadlines, an "I have sent it" tracker and a calendar reminder.
7. **Ask about your policy**, by typing or speaking, in English, ಕನ್ನಡ or हिंदी. The answer comes only from your own documents and shows the exact lines it relies on. Every quote is checked word for word against its source; quotes that don't match are dropped, and the answer is marked "confirm with your insurer". Answers can be read aloud.
8. **The Ombudsman complaint form, filled in.** A PDF in the Rule 14 (Insurance Ombudsman Rules, 2017) format, built from your case, with the grounds of complaint and the usual declarations. It's attached automatically when you file to the Ombudsman, and you can preview it first.
9. **Escalation reminders.** If the insurer hasn't replied 14 days after a complaint sent from ClaimBack, the family gets one email with a link that opens the IRDAI complaint, ready to send (`/case/<id>?file=bima_bharosa`).

## Test kit for judges

[`/test-kit`](https://claimback-plum.vercel.app/test-kit) has **6 complete claim files**. Each has a rejection or settlement letter, the insurance policy, a discharge summary and an **itemised hospital bill**, with the verdict ClaimBack should give:

| # | Case | Expected | Rule |
|---|---|---|---|
| 1 | Non-disclosure of hypertension after 8 years of cover, treatment for dengue | Strong | R1 moratorium, R4 unrelated illness |
| 2 | Road accident inside the 30-day initial waiting period | Strong | R3 accidents are exempt |
| 3 | Pre-existing disease waiting period stretched to 48 months | Strong | R2 36-month cap |
| 4 | Room-rent proportionate cut applied to medicines and the stent, with a lower room limit | Worth appealing | R5 |
| 5 | Closed for missing pharmacy bills and reports | Worth appealing | R6 |
| 6 | Cosmetic rhinoplasty, excluded in plain words | Looks valid | R8 |

**Reliability for judging:** the free Gemini tier allows only a few readings per minute. So when *every* uploaded file is byte-identical (SHA-256) to an official test-kit PDF, the reading step reuses the facts Gemini read from those exact files in an earlier live run (`lib/testkit-cache.json`, built by `scripts/export-testkit-cache.ts`). Everything after that still runs live: the classifier, the clause search, the rules engine and the verdict. Change a single byte, or upload any other document, and Gemini reads it live.

Press **Run this case now** to load a case's four PDFs into the checker (`/check?kit=tc1` … `tc6`), or download them and upload them yourself on **Check my claim**. `npm run make:testkit` rebuilds the PDFs from `lib/testkit.ts`. `npm run test:kit` runs all six end to end against the live site: sign-in, upload, analysis and verdict check. Filing a complaint on these demo cases never emails a real office.

## Filing complaints from the portal

`POST /api/cases/:id/complaint` (`lib/complaints.ts`, `lib/mailer.ts`):

- **Recipients are fixed, never typed in.** The insurer's grievance address must come from the uploaded letter. IRDAI and Ombudsman addresses are built in. So the portal can't be used to email anyone else.
- **The family is reply-to and in copy.** The email is sent as "<name> via ClaimBack". Up to 3 attachments (PDF or photo, 3.5 MB in total) are typed by their bytes, sent with the email and never stored. The letter can go as a PDF too.
- **Every filing is recorded** in `complaints` (body masked) and adds the matching event (`sent_to_company`, `sent_to_irdai` or `sent_to_ombudsman`), so deadlines update. Limits: 6 per hour per user, 10 per case. The email provider sits behind a circuit breaker.
- **Demo cases:** the made-up insurer is never really emailed at any level. Only the family's own copy is sent, marked DEMO.
- **Delivery, either of two ways:**
  - **Gmail SMTP** (no domain needed, about 500 emails a day): set `SMTP_USER` (the Gmail address) and `SMTP_PASS` (a [Google App Password](https://myaccount.google.com/apppasswords)). Complaints are sent from that address as "<name> via ClaimBack".
  - **[Resend](https://resend.com)**: set `RESEND_API_KEY` and `COMPLAINT_FROM` (an address on a domain verified in Resend).

  Without either, real complaints return `mail_off`, and the page still offers "Email it", PDF and WhatsApp. `/api/health` shows which one is active (`email`).

## How it works — our engine decides, Gemini reads and writes

```
 Your documents ──▶ Gemini READS ──▶ ┌──────────── OUR ENGINE DECIDES ─────────────┐ ──▶ Gemini WRITES ──▶ Your result
 (letter, policy,   photos/PDFs →    │ 1. Reason classifier (gte-small, k-NN, k=5) │     plain words +      verdict + quotes
  discharge)        structured JSON  │ 2. Policy-clause search (pgvector, top 3)   │     appeal letter,     + letter + deadlines
                    (quotes, dates,  │ 3. Rules engine R1–R8, deadlines D1–D2      │     using ONLY our
                     amounts, pages) │    → verdict (pure TypeScript, unit tested) │     findings
                                     └─────────────────────────────────────────────┘
```

- **Gemini never decides the verdict.** It extracts facts (quoting, never paraphrasing; `null` when unsure) and later rewrites *our* findings in simple words.
- **Reason classifier (our model):** 90 labelled, made-up rejection sentences (10 × 9 types) are embedded with `gte-small` (384 dims) into `reason_examples`. The letter's reason is embedded the same way; `match_reasons` returns the 5 nearest neighbours by cosine; majority vote = type, mean similarity = confidence. If it disagrees with Gemini, **our classifier wins** and the case is marked "please check".
- **Clause search:** every policy clause Gemini quotes is embedded into `policy_chunks`; the reason + cited clause query returns the top 3 — these are the quotes the reasons show.
- **Rules engine** (`lib/rules.ts`): R1 5-year moratorium · R2 36-month PED cap · R3 accident vs initial waiting · R4 unrelated illness · R5 room-rent cut on the whole bill · R6 missing papers · R7 vague reason · R8 clear exclusion. **Verdict:** any *strong* → Strong; else any *check* → Worth appealing; else Looks valid. **Deadlines are computed here, never by AI:** insurer reply ≈ 2 weeks; Ombudsman after the insurer's reply or 1 month with no reply, within 1 year; Consumer Commission within 2 years; Ombudsman hidden above ₹50 lakh.
- **If Gemini is down or out of quota**, the result still shows the verdict, quotes, deadlines, links and a template letter in all 3 languages (`lib/letters.ts`, `lib/copy.ts`). If no embedding model is reachable, a deterministic keyword classifier takes over.
- Same documents → same verdict, every time.

R5 is deliberately kept at **check**: secondary sources say the IRDAI Health Master Circular (29 May 2024) bars proportionate deduction on pharmacy, implants and diagnostics, but we did not confirm the circular's own wording before the deadline.

## Tech stack

| Area | Choice |
|---|---|
| App | Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 (tokens ported 1:1 from the design's `claimback.css`) |
| Motion | `motion` (Framer Motion): highlighter sweeps, scroll-lit text, masked headline reveals, layout-animated tabs, live step demos, animated accordion. Everything has a reduced-motion fallback |
| Theme / i18n | `next-themes` (`data-theme`, follows the system, remembered) · `lib/i18n/{en,kn,hi}.json` with a cookie + localStorage |
| Backend | Supabase: Postgres + **pgvector**, private Storage bucket `uploads`, **anonymous sign-ins**, row-level security on every table |
| AI | `@google/genai`, structured JSON output (`responseJsonSchema`), model from `GEMINI_MODEL` |
| Our model | `gte-small` embeddings — Supabase Edge Function `embed` (`Supabase.ai.Session('gte-small')`), fallback `@huggingface/transformers` (`Xenova/gte-small`) in Node |
| Other | `zod` validation · `pdf-lib` letter PDFs · `vitest` tests · Vercel Cron daily cleanup |

## Privacy and safety

- No sign-up: an anonymous Supabase session keeps cases on this device.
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
   - SQL editor → run `supabase/migrations/20261205000000_claimback.sql` (tables, pgvector, RLS, match functions, rate limit, private bucket), then `supabase/migrations/20261205010000_production.sql` (per-action rate limits, atomic analysis lock, run metadata).
   - Authentication → URL Configuration → add `https://<your-domain>/auth/callback` to Redirect URLs (for "Save with email").
   - Authentication → Sign In / Providers → enable **Anonymous sign-ins**.
   - Optional (faster embeddings): `npx supabase functions deploy embed --project-ref <ref>`.
2. **Seed our classifier:** `npm run seed:examples`
3. **Sample PDFs and sample rows:** `npm run make:samples` (PDFs land in `public/samples/`).

### Environment variables

| Name | Where it is used |
|---|---|
| `GEMINI_API_KEY` | Server only. Google AI Studio key |
| `GEMINI_MODEL` | Current free-tier Flash model name from AI Studio (defaults to `gemini-flash-latest`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + server |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only**, never sent to the browser |
| `CRON_SECRET` | Protects `/api/cron/cleanup` (Vercel Cron sends it as a Bearer token) |

**On Vercel:** Project → Settings → Environment Variables → add each name above for Production (and Preview), or run `vercel env add GEMINI_API_KEY production` per variable. Redeploy afterwards.

### Production hardening (what's in the backend)

| Concern | How it's handled |
|---|---|
| Config | `lib/env.ts` validates env at startup (names only are logged, never values); missing pieces switch features off instead of crashing. `GET /api/health` reports database, storage, classifier data and Gemini readiness. |
| Gemini reliability | Per-call timeouts (150 s read, 45 s write, 30 s ask), up to 3 attempts with exponential backoff + jitter on 408/5xx, the next Flash model at once on a quota limit (429) or unknown model (404), a retry without "thinking" if a model rejects it, and a circuit breaker. Photos over ~14 MB total go through the Gemini **Files API** and are deleted from Google right after. |
| Never blocked by AI | If Gemini's writing step fails, templates fill the result in all 3 languages; if no embedding model is reachable, a keyword classifier takes over. Verdicts never depend on Gemini. |
| One analysis per case | `claim_case_for_analysis` atomically moves a case from `new`/`error` to `reading`; double clicks get `409`. Runs stuck for 5 minutes can be retried; the daily cron marks them failed. |
| Uploads | Signed upload URLs to a private bucket (no 4.5 MB Vercel limit). Files are typed by their **first bytes** (PDF, JPEG, PNG, WebP, HEIC only), capped at 20 MB, and deleted as soon as reading ends — on success *and* on failure. |
| Abuse | Per-user hourly limits in Postgres: 10 analyses, 30 letters, 20 new cases. Same-origin check on every mutating route, zod validation, ownership checks, RLS on every table. |
| Streaming | Analysis progress is SSE with a 15 s keep-alive; if the browser disconnects the run still finishes and the status column records it (the case page polls it). |
| Security headers | CSP (scripts from self, data only to our Supabase project), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP. |
| Observability | One JSON log line per event with a request id (`x-request-id`), stage outcome and timing; no personal data in logs. Each result stores `engine_version` and `analysis_ms`. |
| Accounts | Anonymous by default. **Save with email** links the anonymous session to an email (confirmation link) or sends a magic link to open saved cases on another phone. |

### Production infrastructure

ClaimBack runs on Vercel, which already provides the reverse proxy, TLS, CDN, load balancing and autoscaling, so there is no Docker, Kubernetes or nginx to maintain. What the app adds on top:

| Concern | Where | What it does |
|---|---|---|
| **Rate limiting** | `lib/gateway.ts` + `lib/ratelimit.ts`, Postgres `bump_rate_limit_bucket` | Per-IP sliding window by route class (read 120/min, write 30, AI 12) with `RateLimit-*` / `Retry-After` headers, then per-user hourly quotas in Postgres shared by every instance. |
| **Caching** | `lib/cache.ts`, `/api/samples`, `next.config.ts` | In-memory LRU + TTL with single-flight loading (embeddings of identical text, sample views, Gemini model list, health checks); HTTP `ETag` → `304`, `s-maxage` + `stale-while-revalidate` on Vercel's CDN. Personal data is `no-store` everywhere. |
| **API gateway** | `proxy.ts` + `lib/gateway.ts` | Route table with method allow-lists (`405` + `Allow`), unknown routes `404`, body-size limits (`413`), versioned `/api/v1/*`, request ids, per-IP limits, `Server-Timing`, all before a handler runs. |
| **Circuit breaker** | `lib/breaker.ts` around Gemini and the embedding function | closed → open after repeated failures → half-open trial → closed. While Gemini's circuit is open, new analyses get `503 busy` at once and letters use templates; while the embed circuit is open, the same model runs locally. |
| **Service registry** | `lib/services.ts` | Upstream URLs in one place (`SERVICE_<NAME>_URL` override or derived from the Supabase URL); `/api/health` lists them with their circuit state. |
| **CI/CD** | `.github/workflows/ci.yml` + Vercel Git integration | Every push and PR: lint → typecheck → tests → build. Every push to `main` is deployed by Vercel, then CI checks the live `/api/health/ready`. |

Health endpoints: `GET /api/health` (full report), `/api/health/live` (liveness), `/api/health/ready` (readiness, `503` when the database or storage is down).

### Admin dashboard

`/admin` shows usage and outcomes for the last 7, 30 or 90 days (compared with the period before): cases, success rate, analysis time, amount disputed, daily activity by verdict, rejection reasons, the user journey (started → analysed → letter → sent → escalated), insurers, languages, failures, rate-limit use, recent cases and live system health (dependencies, circuit breakers, caches). It shows **no personal data**: no names, policy numbers, letters or files.

Sign-in uses one password from the server environment (`ADMIN_PASSWORD`, 12+ characters). A successful sign-in sets an httpOnly, `SameSite=Strict` cookie signed with HMAC that lasts 12 hours. Attempts are limited to 8 per minute per IP. Without `ADMIN_PASSWORD` the admin area stays switched off.

### Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Tests (`tests/`, 80) include the circuit breaker (open → half-open → closed), the TTL cache (expiry, LRU, single-flight), the sliding-window limiter, the API gateway (404/405/413/429, `/api/v1` rewrite, a route-table entry for every handler), service discovery, an integration test of the whole pipeline with a fake database and mocked Gemini (stage order, files deleted, masking, template fallback, non-documents refused), file-type sniffing, k-NN voting, CSRF origin checks, `.ics` and PDF output, and every rule R1–R8, deadlines D1–D2, the verdict logic, rupee formatting, Aadhaar/phone masking, the template-letter fallback, and that the 3 sample cases get Strong / Worth appealing / Looks valid with every quote present on its cited page.

## API

Every route is also served under the versioned path `/api/v1/...` (the gateway rewrites it).

| Route | Does |
|---|---|
| `POST /api/cases` | Creates a case; returns signed upload URLs |
| `POST /api/cases/:id/analyze` | Runs the pipeline; streams `reading → checking → writing → done` (SSE) |
| `GET / DELETE /api/cases/:id` | The case / delete it |
| `POST /api/cases/:id/letter` | Letter for `{ level, language }` |
| `POST /api/cases/:id/complaint` | Files the complaint by email to the insurer, IRDAI or an Ombudsman office (multipart: payload + up to 3 files) |
| `POST /api/cases/:id/ask` | Grounded question answering over the case's documents (`{ question, lang }`) |
| `POST /api/cases/:id/ombudsman-form` | The pre-filled Ombudsman complaint form as a PDF |
| `POST /api/cases/:id/events` | "I sent it" / "they replied"; returns the next deadline |
| `GET /api/cases/:id/calendar.ics` | Calendar reminder |
| `GET/POST /api/cases/:id/letter.pdf` | Letter as PDF (Kannada/Hindi letters use the browser's print-to-PDF, which shapes Indic scripts correctly) |
| `GET /api/samples/:slug` | A pre-computed sample case |
| `GET /api/cron/cleanup` | Daily cleanup and escalation reminders |
| `GET /api/health` | Full status: dependency checks, circuit states, cache stats, service registry, region |
| `GET /api/health/live` · `/ready` | Liveness · readiness (503 when the database or storage is down) |
| `GET /auth/callback` | Finishes a "Save with email" link |
| `POST /api/admin/login` · `/logout` | Admin sign-in / sign-out (session cookie) |

## Official links used

[Bima Bharosa](https://bimabharosa.irdai.gov.in) (155255 / 1800 4254 732) · [IRDAI policyholder help](https://policyholder.gov.in) · [Insurance Ombudsman](https://www.cioins.co.in) · [e-Jagriti](https://e-jagriti.gov.in) · [National Consumer Helpline](https://consumerhelpline.gov.in) (1915) · [NALSA](https://nalsa.gov.in) (15100). The app warns users to beware of fake complaint websites.

## Credits and licences

The visual design was made with Claude Design from 21st.dev research. **No component code was copied or installed**; each pattern below was rebuilt locally from scratch and restyled to the ClaimBack palette (`components/ui`, `components/home`). Credit to the original authors for the ideas:

| Pattern | Original (21st.dev) | Where |
|---|---|---|
| Tubelight Navbar | Ayushmaan Singh (@ayushmxxn) | Navbar (`components/Nav.tsx`) |
| Background Paths | @kokonutd (Kokonut UI) | Hero |
| Container Text Flip | @manuarora700 (Aceternity UI) | Hero word rotate |
| Animated Beam, Animated Circular Progress Bar, Number Ticker, Blur Fade, Marquee | @dillionverma (Magic UI) | Decide diagram, 71p ring, ₹ tickers, section entrances, final CTA |
| Tracing Beam, Multi Step Loader | @manuarora700 (Aceternity UI) | How-it-works scroll rail, analysing card |
| Text Reveal (scroll-lit words) | Magic UI (@dillionverma) | "Why this exists" statement |
| Bento Grid | Magic UI (@dillionverma) | "What you get" |
| FAQ accordion (numbered, animated height) | 21st.dev community FAQ sections | FAQ |
| AI Loader | @beratberkayg | Hero scan line |
| File Upload Field | @bidyut10 | Upload slots |
| Spotlight Card | @easemize | Verdict card lift and stamp |
| Accordion | shadcn/ui (@shadcn) | Result-page folds (native `<details>`) |
| Timeline / stepper | 21st.dev community | Where-to-complain route finder, deadline tracker |

Libraries: Next.js, React, Tailwind CSS, motion, next-themes, Supabase, @google/genai, @huggingface/transformers, pdf-lib, zod, vitest (all open source). Fonts: Bricolage Grotesque, Atkinson Hyperlegible Next, Instrument Serif, Geist Mono, Noto Sans Kannada, Noto Sans Devanagari (SIL Open Font License). Embedding model: `gte-small` (Alibaba DAMO, MIT).

**Kannada and Hindi text is to be reviewed by a native speaker.**

## Future work

- Fine-tune our own classifier (or self-host Gemma) once real, consented cases are collected.
- Confirm the Master Circular wording and raise R5 to *strong*.
- "Before you buy" policy check (the page is a preview today), voice input, save-with-email.

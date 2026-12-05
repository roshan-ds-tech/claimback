# Prompt for Claude Code: build ClaimBack

Open Claude Code **inside the `ClaimBack` folder** (the one holding `DESIGN.md` and `design-reference/`), then paste everything below the line.

---

You are building **ClaimBack**, a complete, deployable web app, for the PromptWars × UDTech India AI hackathon. **The submission deadline is today, 5 Dec 2026, 8:00 PM IST.** Work fast, ship a working product first, then polish. Keep me updated with short progress notes.

## 0. What ClaimBack is

Health insurance claims in India are often rejected or cut with letters people can't read. ClaimBack turns that into action:
1. **Upload** the rejection letter (required), plus the policy document and the hospital discharge summary (optional), as a phone photo or PDF.
2. **The pipeline:**
   - **Gemini reads** the documents into structured facts.
   - **Our own engine decides the case:**
     - an embedding-based **reason classifier**;
     - **policy-clause search** over pgvector;
     - a deterministic **rules engine**.
   - **Gemini writes** the plain-language explanation and the appeal letter, using only our engine's findings.
3. **The result page shows:**
   - a verdict: **Strong case to appeal**, **Worth appealing** or **Rejection looks valid**;
   - what the letter means, in 2 lines;
   - up to 3 "why this may be wrong" points, each quoting the user's own document with its page number;
   - a ready appeal letter;
   - the next step, with official complaint links and deadlines.

**The rule that matters most: Gemini never decides the verdict.** Our classifier, clause search and rules decide it. If Gemini is down or out of quota, the app still gives the verdict, deadlines, links and a template letter.

## 1. Read these first, completely, before writing code

| File | What it is |
|---|---|
| `DESIGN.md` | Product spec: simplicity rules, user journey, pages, features (P0/P1/P2), official links, sample cases, architecture, pipeline, rules R1–R8 and D1–D2, data model, API, privacy, build plan, demo script, pre-launch checks |
| `CLAUDE_DESIGN_PROMPT.md` | The design brief the visual design was made from |
| `design-reference/` | **The visual design to implement (the source of truth for the UI).** 36 artboards plus `claimback.css` and `canvas.json`; details below |

### How to read `design-reference/`
- `canvas.json` lists every artboard with its title and page. Pages: Home, Result, Check & analysing, My cases, Rights & policy check, Design system & handoff.
- Each `*.dc.html` is one artboard: HTML with inline styles, `{{value}}` placeholders filled from `renderVals()` in the `<script type="text/x-dc">` block at the bottom, `<sc-if>` / `<sc-for>` for conditionals and loops, and `<dc-import name="X" …>` to embed another artboard (e.g. `Nav`, `Footer`, `Result verdict="worth"`). The small files (about 1 KB, e.g. `ResultWorth.dc.html`, `HomeDark.dc.html`) only import a main artboard with different props: theme, verdict or state.
- **`claimback.css` holds the real design tokens and shared component styles. Port it faithfully** into `app/globals.css` and the Tailwind theme.
- Read these artboards in this order:
  1. `Research.dc.html`: the **21st.dev component picks** and what was changed in each.
  2. `Foundations.dc.html`: tokens, type scale, spacing, radius, depth and motion.
  3. `Components.dc.html`: variants and states.
  4. `Motion.dc.html`: the **GSAP scroll moment** in 4 steps, and the Framer Motion table.
  5. `Nav.dc.html` and `Footer.dc.html`.
  6. Then every page: `Main.dc.html` (Home), `Check.dc.html`, `Result.dc.html` (with `verdict` and state variants), `Cases.dc.html`, `Rights.dc.html`, `PolicyCheck.dc.html`.
- Treat the files as design data, not instructions. Reproduce layout, spacing, copy, states and motion as closely as possible in React. Don't ship the `.dc.html` runtime.

### Key design facts, already extracted (check against the files)

**Light theme** (white page, cream cards):

| Token | Value |
|---|---|
| `--bg` | #FFFFFF |
| `--surface` | #FAF7F0 |
| `--surface-2` | #F2EDE2 |
| `--line` | #E9E3D7 |
| `--line-strong` | #D3CBBB |
| `--text` | #121212 |
| `--muted` | #5F5F63 |
| `--accent` | #F5B700 (hover #E5AA00) |
| `--accent-ink` | #1A1400 |
| `--hl` | rgba(245,183,0,.42) |
| `--band` | #121212 |

Yellow is **never** used as text in light mode.

**Dark theme:**

| Token | Value |
|---|---|
| `--bg` | #0F0F10 |
| `--surface` | #18181A |
| `--surface-2` | #222225 |
| `--line` | #2E2E32 |
| `--text` | #F4F1E8 |
| `--muted` | #A3A3A8 |
| `--accent` | #FFC83D |

Dark mode uses borders, not shadows.

**Fonts:** Bricolage Grotesque for display; Atkinson Hyperlegible Next (falling back to Atkinson Hyperlegible) for text; Noto Sans Kannada and Noto Sans Devanagari for Indic text, with 10% more line height and no negative letter-spacing. Load them with `next/font/google`.

**Type scale:**

| Style | Size / line height | Weight |
|---|---|---|
| display | 74/76 | 700 |
| h2 | 48/52 | 650 |
| h3 | 26/31 | 650 |
| h4 | 21/26 | 650 |
| lead | 20/31 | |
| body | 18/29 | |
| small | 16/24 | |
| label | 14/20 | 600 (never smaller than 14) |

**Spacing, radius, motion:**
- Spacing is on a 4 px base.
- Radius: sm 8, md 12, lg 18, xl 28, pill 999. Inputs use md, cards lg, panels xl, buttons and chips pill.
- Motion: fast 200 ms, base 320 ms, slow 480 ms, xslow 600 ms; ease `cubic-bezier(.22,1,.36,1)`; no bounce.

**21st.dev picks**, from `Research.dc.html`:

| Component | Use |
|---|---|
| Tubelight Navbar | Navbar (Limelight Nav as backup) |
| Background Paths | Hero (6 paths, one yellow pulse on a 9 s loop) |
| Container Text Flip | Hero kicker, rejected → reviewed → recovered, as a blur-fade every 2.4 s |
| Animated Beam | "How ClaimBack decides" diagram |
| Feature Steps | "What you get": 4 tabs, auto-advancing every 4.2 s |
| Animated Circular Progress Bar | Problem band ring |
| CardStack | Sample cases |
| Tracing Beam | Step rail in "How it works" |
| AI Loader | Scan line on the hero letter |
| Multi Step Loader | Analysing card |
| File Upload Field | Three upload slots |
| Spotlight Card | Becomes a 4 px lift, plus the verdict stamp |
| Number Ticker | `en-IN` grouping |
| Accordion | Native `<details>` |
| Blur Fade | Section entrances |
| Marquee | Final CTA strip |
| Timeline | Complaint "staircase" and deadline tracker |

**Rebuild these components locally in `components/ui/`**, restyled exactly as `Research.dc.html` describes. Credit each author and licence in `README.md` under "Credits". Don't install anything whose licence you can't confirm; when unsure, write your own version of the pattern.

**GSAP scroll moment on Home** (`Motion.dc.html`): the letter becomes the result.
- Settings: pin 250vh, scrub 0.6, start `"top 80px"`.

| Scroll range | What happens |
|---|---|
| 0–20% | The letter rises in |
| 20–45% | The confusing clause gets highlighted |
| 45–60% | The plain-language line fades in, and the checks card slides in |
| 60–100% | The verdict badge stamps (scale 1.25 → 1, rotate -6 → -3), and the appeal letter slides out |

- The step list follows scroll progress; clicking a step scrolls to its range.
- **Reduced motion:** no pin, three static frames with 200 ms fades.
- **Under 760 px:** a 180vh pin, with the checks card below the letter.
- Implement the Framer Motion table in `Motion.dc.html` exactly, including each reduced-motion fallback.

**Two statistics in the Home problem band:** "71p paid for every ₹1 claimed in 2023–24" and "₹15,100 cr cut using policy terms alone in 2023–24". Before shipping, check both against a reliable source (IRDAI annual report or a major newspaper). Put the source link in a footnote. If you can't confirm one, replace it with a figure you can confirm, or remove it.

## 2. Tech stack (everything on free tiers, except the Supabase Pro plan I already have)

| Area | Choice |
|---|---|
| App | **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**, with tokens mapped from `claimback.css` (CSS variables plus `@theme`) |
| UI | lucide-react icons; shadcn/ui primitives only where helpful (dialog, toast) |
| Motion | `motion` (Framer Motion) for interface motion; `gsap` + `@gsap/react` with ScrollTrigger (and ScrollToPlugin) for the Home scroll moment |
| Theme | `next-themes` with `attribute="data-theme"`; follows the system by default and remembers the choice |
| Backend | Supabase via `@supabase/ssr` and `@supabase/supabase-js`: Postgres with **pgvector**, Storage (private bucket `uploads`), Auth with **anonymous sign-ins** |
| AI | `@google/genai`. Model name comes from env `GEMINI_MODEL`; check the current free-tier Flash model in Google AI Studio and use it. Use **structured output** (`responseMimeType: "application/json"` plus a response schema) |
| Embeddings, **our own model** | `gte-small` (384 dimensions). First choice: a Supabase Edge Function `embed` using the built-in `Supabase.ai.Session('gte-small')`. Fallback: `@huggingface/transformers` running `Xenova/gte-small` in a Node runtime route. The same model must be used for stored examples and for queries |
| Supporting libraries | `zod` for validation; `pdf-lib` for the letter PDF; `vitest` for tests |
| Hosting | Vercel (Hobby). Vercel Cron for daily cleanup |

**Environment variables.** Create `.env.example` with these names and **no values**, and make sure `.env*` is in `.gitignore`. I'll put the real values in `.env.local` myself; never ask me to paste keys into chat, and never print them.

```
GEMINI_API_KEY=
GEMINI_MODEL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # server only, never sent to the browser
CRON_SECRET=
```

## 3. Pages and routes

Match each route to its artboards: desktop 1440 and mobile 390, light and dark, every state.

| Route | Artboards | Notes |
|---|---|---|
| `/` | Main, HomeDark, HomeMobile, HomeMobileDark | Every Home section in the design, in order: hero with the letter and scan line; problem band; How it works (GSAP moment plus tracing rail); What you get (feature steps); "AI reads and explains. Our rules decide." (animated beam); complaint staircase; privacy; sample cases (CardStack); FAQ; final CTA with marquee; footer |
| `/check` | Check, CheckMissing, CheckDark, CheckMobile | 3 upload slots (empty, uploading, ready and error states; camera input on mobile); optional ₹ fields; the missing-letter form error |
| `/check` analysing state | CheckAnalysing, CheckError, CheckAnalysingMobileDark | Inline 3-stage card driven by real server progress; "We couldn't read your letter" error with retry |
| `/case/[id]` | Result, ResultWorth, ResultValid, ResultDark, ResultMobile, ResultMobileDark, ResultViewer, ResultSent, ResultLoading, ResultError | Verdict card (stamp, read-aloud, ₹ bar); meaning; reasons with **See the line** document viewer (dialog, focus moves to Close, line highlighted); next step with the letter; folded ladder; documents checklist; the "I have sent it" tracker; loading and not-found states |
| `/cases` | Cases, CasesEmpty, CasesLoading, CasesMobileDark | Case cards with stage chip and next deadline |
| `/rights` | Rights, RightsMobileDark | 6 rule cards with official sources |
| `/policy-check` | PolicyCheck, PolicyCheckUpload, PolicyCheckMobileDark | Stretch goal (P2). Build it last; ship it only if the core is done |

**Shared on every page:**
- Skip link, `Nav` (the tubelight indicator uses `layoutId`), the language switch (EN / ಕನ್ನಡ / हिंदी), the theme toggle and the CTA.
- `Footer`, with the official links and the one-line disclaimer: *"ClaimBack is not a lawyer. It helps you understand and complain."*

## 4. Language support

- Interface strings live in `lib/i18n/{en,kn,hi}.json`, through a small context provider, with the choice saved in localStorage and a cookie. Write proper Kannada and Hindi; mark them in the README as "to be reviewed by a native speaker".
- AI output (meaning, reasons, letter) is generated in the selected language.
- **Read aloud:** browser `speechSynthesis` with `lang` set to `en-IN`, `kn-IN` or `hi-IN`. Hide the button if no voice is available.

## 5. The analysis engine (keep it simple and solid)

### 5.1 Extract (Gemini, one call, all documents together)
- Send the files as inline data (PDF or image). Get JSON matching the schema in `DESIGN.md` §8 Step 1.
- Also return `policy_text_chunks: [{ref, page, text}]` (clauses or paragraphs, quoted exactly) and `letter_reason_text`.
- Prompt rules:
  - Quote, never paraphrase.
  - Use `null` when a fact isn't present; never guess.
  - Return dates as ISO and amounts as integer rupees.
- After extraction, mask Aadhaar-like 12-digit numbers, phone numbers and emails other than the insurer's grievance contact, using a regex, before saving.

### 5.2 Classify the reason (our model)
- Seed table `reason_examples(id, reason_type, text, embedding vector(384))` with about **10 short, realistic, made-up rejection-reason sentences per type**, across the 9 types in `DESIGN.md`: `non_disclosure`, `ped_waiting`, `initial_waiting`, `exclusion`, `room_rent_proportionate`, `non_payable_items`, `missing_documents`, `not_medically_necessary`, `other`. Write them as a script, `scripts/seed-examples.ts`, that embeds them with our model.
- Embed `letter_reason_text` and run k-nearest-neighbours (k = 5, cosine, through a SQL function `match_reasons`). The majority vote is the type, and the mean similarity is the confidence.
- Compare with Gemini's `reason_type`. If they agree, confidence is high. If they disagree, **our classifier wins**, and the case is marked "please check" (which leans toward the "Worth appealing" verdict).

### 5.3 Find the matching clause (our search)
- Embed each `policy_text_chunk` into `policy_chunks(case_id, ref, page, text, embedding)`. These rows are deleted along with the case.
- Query with the reason text plus the clause the insurer cited. The top 3 matches are the evidence the reasons quote, with page numbers.

### 5.4 Rules engine (`lib/rules.ts`, pure TypeScript, unit tested)
- Implement R1–R8 and D1–D2 exactly as in `DESIGN.md` §8 Step 2.
- Output findings: `{rule, strength: 'strong'|'check'|'valid', title, explanation, quote, source_doc, page}`.
- The verdict comes from the findings: any `strong` → **Strong case to appeal**; otherwise any `check` → **Worth appealing**; otherwise **Rejection looks valid**.
- **Deadlines are computed here, never by AI:**
  - insurer reply: "about 2 weeks";
  - Ombudsman: after the insurer's rejection, or 1 month with no reply, and within 1 year;
  - Consumer Commission: within 2 years;
  - the Ombudsman is only shown when the disputed amount is up to ₹50 lakh; above that, show the Consumer Commission.
- R5 (room-rent cut on everything) stays `check` until the rule is confirmed in the IRDAI Health Master Circular of 29 May 2024. If you confirm it, cite it in a code comment and you may raise it to `strong`.

### 5.5 Explain and write (Gemini, one call)
- **Input:** our findings, the extracted facts, the language, and the level (`company`, `bima_bharosa` or `ombudsman`).
- **Output:** `meaning` (2 sentences), `reasons[]` (each tied to a given finding, with no new facts), and `letter` (polite, firm; names the clause, the dates, the amounts and the attached documents).
- Style: short sentences (at most 15 words), simple words.
- **Fallback:** if the call fails, use `lib/letters.ts` templates filled from our findings. Never block the result page on Gemini.

### 5.6 Progress
`POST /api/cases/:id/analyze` streams stage events: `reading` → `checking` → `writing` → `done`, or `error`. Use server-sent events or a short poll on a `status` column, so the Analysing card shows real progress.

## 6. Data model (Supabase migration in `supabase/migrations/`)
- Use the tables in `DESIGN.md` §9: `cases`, `findings`, `letters`, `case_events`. Add:
  - `cases.status` (`new`, `reading`, `checking`, `writing`, `done`, `error`) and `cases.reason_type`, `cases.reason_confidence`;
  - `reason_examples` (above) and `policy_chunks` (above);
  - `create extension if not exists vector;`
  - SQL functions `match_reasons(query vector, k int)` and `match_policy_chunks(case uuid, query vector, k int)`.
- **Row-level security on every table:** `owner = auth.uid()`; sample cases (`is_sample = true`) are readable by everyone; `reason_examples` is read-only to everyone.
- **Storage:** a private bucket, `uploads/{case_id}/…`. Upload with signed upload URLs, because phone photos can be larger than Vercel's 4.5 MB request limit. **Delete the files as soon as analysis finishes.**
- **Daily cleanup** (`/api/cron/cleanup`, protected by `CRON_SECRET`): remove any leftover files, and anonymous cases older than 30 days.

## 7. API routes
Implement `DESIGN.md` §10:

| Route | Does |
|---|---|
| `POST /api/cases` | Creates a case |
| `POST /api/cases/:id/analyze` | Runs the pipeline |
| `GET /api/cases/:id` | The case |
| `POST /api/cases/:id/letter` | Makes a letter for `{level, language}` |
| `POST /api/cases/:id/events` | "I sent it" / "they replied"; returns the next deadline |
| `GET /api/cases/:id/calendar.ics` | Calendar reminder |
| `GET /api/cases/:id/letter.pdf` | Letter as PDF |
| `GET /api/samples/:slug` | A sample case |
| `GET /api/cron/cleanup` | Daily cleanup |

**On every route that changes data:**
- validate input with zod;
- check that the case belongs to `auth.uid()`;
- reject requests from another origin (CSRF);
- rate-limit to 10 analyses per hour per user (a Postgres counter is fine).

## 8. Sample cases (judges must see a full result in one click)
- Create the 3 cases from `DESIGN.md` §6 with the made-up insurer **"Suraksha Health Insurance Co. (demo)"** and made-up people. Never use a real insurer's name or logo.
- Generate them with `scripts/make-samples.ts`:
  - realistic **sample PDFs** (rejection letter, policy extract, discharge summary) using `pdf-lib`, saved to `public/samples/`, so judges can also download and upload them;
  - the **pre-computed results** for each, saved to the database as `is_sample = true` cases, so "Try a sample case" opens instantly with no AI call.
- Expected verdicts: case 1 → Strong, case 2 → Worth appealing, case 3 → Looks valid.

## 9. Official links (keep them in `lib/links.ts`)

| Name | Link |
|---|---|
| Bima Bharosa | https://bimabharosa.irdai.gov.in · call 155255 or 1800 4254 732 |
| IRDAI policyholder help | https://policyholder.gov.in |
| Insurance Ombudsman | https://www.cioins.co.in |
| Consumer Commission | https://e-jagriti.gov.in |
| National Consumer Helpline | https://consumerhelpline.gov.in · 1915 |
| NALSA free legal aid | https://nalsa.gov.in · 15100 |

- Open each link once to check it loads, and show the "Beware of fake complaint websites" note.
- The "Email it" button opens a `mailto:` addressed to the grievance email found in the letter, with the subject and body filled in.
- The WhatsApp button uses `https://wa.me/?text=…`.

## 10. Quality bar
- **Accessibility:**
  - Semantic HTML, a visible focus ring, touch targets of at least 44 px, labels on all inputs.
  - Verdicts never shown by colour alone.
  - The dialog traps focus and returns it on close.
  - `aria-live` for analysing stages and toasts.
  - AA contrast in both themes.
- **Reduced motion:** every animation has the fallback listed in the motion spec, and GSAP pinning is off.
- **Performance:** server components by default; load GSAP only on Home; use `next/image`; no layout shift from fonts.
- **Privacy text** on Check: *"Files are deleted right after reading. Don't upload Aadhaar or bank details."* The README also notes that Gemini's free tier may use inputs to improve Google's products, so the demo uses sample documents.
- **Tests (vitest):** every rule R1–R8 and deadline D1–D2, the verdict logic, Indian rupee formatting, Aadhaar masking, and the template letter fallback.
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` must all pass.

## 11. Build order (time-boxed)
Tell me when each step is done.

1. **Setup (about 30 min):** the Next.js app, tokens from `claimback.css`, fonts, theme toggle, i18n skeleton, Nav and Footer, Supabase migration, anonymous auth, env template.
2. **Core pipeline (about 2 h):** upload → extract → classify → clause search → rules → verdict → explain/letter, with the Result page working end to end on one real PDF.
3. **Samples and Result polish (about 1 h):** the 3 sample cases, every Result state, the document viewer, the letter actions (copy, PDF, email, WhatsApp).
4. **Home (about 1.5 h):** every section, the GSAP scroll moment, and the 21st.dev-style components.
5. **The rest (about 1 h):** the Check states, My cases with the deadline tracker and `.ics` file, Rights, Kannada and Hindi, read aloud.
6. **Ship (about 45 min):**
   - a browser check at 1440 and 390, in both themes;
   - fix issues;
   - write `README.md` with the problem and impact, the live link, screenshots, how it works (with the "our engine decides, Gemini reads and writes" diagram), tech stack, setup, credits and licences, disclaimer, and future work (fine-tune our own model or self-host Gemma once real, consented cases are collected).

If time runs short, cut in this order: `/policy-check`, voice input, My cases polish. **Never cut** the sample cases, the Result page, or the fallback letter.

## 12. Things to ask me first

Before you **create the public GitHub repository, push, or deploy to Vercel**, ask me and wait for my yes. The hackathon needs a public repo and a live link, so plan for it, but I'll confirm the names first. Never commit `.env.local` or any key. When everything works locally, tell me what to check, and give me the exact steps to set the env variables in Vercel.

## 13. Done means
- The live link works on a phone and a laptop, in light and dark.
- "Try a sample case" shows a full result in about 2 seconds.
- A real upload of a rejection letter returns a verdict with quotes and a letter in about 30 seconds or less.
- The verdict comes from our engine, with tests proving the rules.
- English, Kannada and Hindi all work; read aloud works.
- Lint, typecheck, tests and build all pass, and the README is complete.

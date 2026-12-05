# ClaimBack

**Insurance claim rejected? Find out if it's fair, and get your money back.**

ClaimBack reads a health-insurance rejection letter, explains it in plain words, checks it against your policy, writes the appeal letter, and shows exactly where to complain next — with official links and deadlines. In English, ಕನ್ನಡ and हिंदी.

Built for **PromptWars × UDTech India** (5 Dec 2026).

- **Live link:** _to be added after deploy_
- **Try it without uploading anything:** open the site and click **Try a sample case**.

> ClaimBack is not a lawyer. It helps you understand and complain.

---

## The problem

In 2023–24, Indian health insurers rejected or cut about **₹26,000 crore** of claims: ₹10,937 cr repudiated plus ₹15,100 cr disallowed under policy terms. Only **71 paise of every ₹1 claimed was paid** (IRDAI Annual Report 2023–24, as reported by [Business Standard](https://www.business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15-100-cr-during-fy24-irdai-124123000562_1.html) and [Moneylife](https://moneylife.in/article/health-insurance-claims-worth-rs2603765-crore-rejected-by-insurers-in-fy2324-govt/76282.html)).

Rejection letters quote clauses most families can't read. Few know that complaining is free, or that rules like the 5-year moratorium protect them. So they give up and pay from their own pocket.

## What you get

1. **A verdict** — *Strong case to appeal*, *Worth appealing* or *Rejection looks valid* — never by colour alone.
2. **What the letter means**, in 2 lines, with tap-to-explain jargon.
3. **Up to 3 reasons it may be wrong**, each quoting the exact line from *your own* document, with its page. **See the line** opens the page with that line highlighted.
4. **A ready appeal letter** (company, Bima Bharosa or Ombudsman level; any of 3 languages): copy, PDF, email to the grievance officer found in your letter, or WhatsApp.
5. **The next step**, the full complaint ladder, deadlines, an "I have sent it" tracker and a calendar reminder.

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
| Gemini reliability | Per-call timeouts (90 s read, 30 s write), 3 attempts with exponential backoff + jitter on 408/429/5xx, fallback model on 404. Photos over ~14 MB total go through the Gemini **Files API** and are deleted from Google right after. |
| Never blocked by AI | If Gemini's writing step fails, templates fill the result in all 3 languages; if no embedding model is reachable, a keyword classifier takes over. Verdicts never depend on Gemini. |
| One analysis per case | `claim_case_for_analysis` atomically moves a case from `new`/`error` to `reading`; double clicks get `409`. Runs stuck for 5 minutes can be retried; the daily cron marks them failed. |
| Uploads | Signed upload URLs to a private bucket (no 4.5 MB Vercel limit). Files are typed by their **first bytes** (PDF, JPEG, PNG, WebP, HEIC only), capped at 20 MB, and deleted as soon as reading ends — on success *and* on failure. |
| Abuse | Per-user hourly limits in Postgres: 10 analyses, 30 letters, 20 new cases. Same-origin check on every mutating route, zod validation, ownership checks, RLS on every table. |
| Streaming | Analysis progress is SSE with a 15 s keep-alive; if the browser disconnects the run still finishes and the status column records it (the case page polls it). |
| Security headers | CSP (scripts from self, data only to our Supabase project), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP. |
| Observability | One JSON log line per event with a request id (`x-request-id`), stage outcome and timing; no personal data in logs. Each result stores `engine_version` and `analysis_ms`. |
| Accounts | Anonymous by default. **Save with email** links the anonymous session to an email (confirmation link) or sends a magic link to open saved cases on another phone. |

### Production infrastructure

Full details, diagrams and commands: [`deploy/README.md`](deploy/README.md).

| # | Concern | Where | What it does |
|---|---|---|---|
| 1 | **Rate limiting** | `deploy/nginx/nginx.conf`, `lib/gateway.ts` + `lib/ratelimit.ts`, Postgres `bump_rate_limit_bucket` | Three layers: nginx per-IP `limit_req` → app gateway per-IP sliding window by route class (read 120/min, write 30, AI 12) with `RateLimit-*` / `Retry-After` headers → per-user hourly quotas in Postgres shared by every instance. |
| 2 | **Caching** | `lib/cache.ts`, `/api/samples`, `next.config.ts`, nginx `proxy_cache` | In-memory LRU + TTL with single-flight loading (embeddings of identical text, sample views, Gemini model list, health probes); HTTP `ETag` → `304`, `s-maxage` + `stale-while-revalidate` for the CDN; immutable assets cached at nginx. Personal data is `no-store` everywhere. |
| 3 | **Load balancing** | nginx `upstream` (least_conn), Kubernetes Service + HPA | 3+ replicas; `least_conn` so long SSE analyses spread out; passive health checks and retry of idempotent requests on another replica; readiness probes drop unhealthy pods. `x-served-by` shows which replica answered. |
| 4 | **Reverse proxy** | `deploy/nginx/nginx.conf`, `deploy/k8s/gateway.yaml` | One public entry point; TLS termination; SSE-safe buffering/timeouts; gzip; JSON access logs with request id and upstream. |
| 5 | **API gateway** | `proxy.ts` + `lib/gateway.ts`, Gateway API `HTTPRoute` | Route table with method allow-lists (`405` + `Allow`), unknown routes `404`, body-size limits (`413`), versioned `/api/v1/*`, request ids, per-IP limits, `Server-Timing` — all before a handler runs. |
| 6 | **CI/CD** | `.github/workflows/ci.yml` | Lint → typecheck → tests → build; Docker build + container smoke test; nginx `-t`; kustomize render + kubeconform; on `main`: push image to GHCR, deploy to Vercel, post-deploy health check. |
| 7 | **Docker** | `Dockerfile`, `docker-compose.yml` | Multi-stage, Next.js standalone, non-root, read-only filesystem, `HEALTHCHECK`; compose runs 3 replicas behind nginx. |
| 8 | **Kubernetes** | `deploy/k8s/` (kustomize) | Deployment (rolling, zero-downtime, probes, `preStop`, spread across zones), Services, HPA (3–12), PDB, Gateway/HTTPRoute, NetworkPolicy, CronJob, restricted Pod Security. |
| 9 | **Service discovery** | `lib/services.ts`, cluster DNS, Docker DNS in nginx | Upstreams resolved from `SERVICE_<NAME>_URL` or derived defaults; the app is found via `claimback.claimback.svc.cluster.local` (+ headless `claimback-pods`); nginx re-resolves `app` every 10 s so scaled replicas join on their own. `/api/health` shows the registry. |
| 10 | **Circuit breaker** | `lib/breaker.ts` around Gemini and the embedding function | closed → open after repeated failures → half-open trial → closed. While Gemini's circuit is open, new analyses get `503 busy` at once and letters use templates; while the embed circuit is open, the same model runs locally. States are in `/api/health`. |

Health endpoints: `GET /api/health` (full report), `/api/health/live` (liveness), `/api/health/ready` (readiness, `503` when the database or storage is down).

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
| `POST /api/cases/:id/events` | "I sent it" / "they replied"; returns the next deadline |
| `GET /api/cases/:id/calendar.ics` | Calendar reminder |
| `GET/POST /api/cases/:id/letter.pdf` | Letter as PDF (Kannada/Hindi letters use the browser's print-to-PDF, which shapes Indic scripts correctly) |
| `GET /api/samples/:slug` | A pre-computed sample case |
| `GET /api/cron/cleanup` | Daily cleanup |
| `GET /api/health` | Full status: dependency checks, circuit states, cache stats, service registry, replica |
| `GET /api/health/live` · `/ready` | Liveness · readiness (503 takes a replica out of the load balancer) |
| `GET /auth/callback` | Finishes a "Save with email" link |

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

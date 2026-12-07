# ClaimBack architecture and operations

Reference for the backend: how it is hardened, how it runs in production, the admin dashboard, and the API.
For an overview, see the [README](../README.md).

## Production hardening (what's in the backend)

| Concern               | How it's handled                                                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Config                | `lib/infra/env.ts` validates env at startup (names only are logged, never values); missing pieces switch features off instead of crashing. `GET /api/health` reports database, storage, classifier data and Gemini readiness.                                                                                                                                                   |
| Gemini reliability    | Per-call timeouts (150 s read, 45 s write, 30 s ask), up to 3 attempts with exponential backoff + jitter on 408/5xx, the next Flash model at once on a quota limit (429) or unknown model (404), a retry without "thinking" if a model rejects it, and a circuit breaker. Photos over ~14 MB total go through the Gemini **Files API** and are deleted from Google right after. |
| Never blocked by AI   | If Gemini's writing step fails, templates fill the result in all 3 languages; if no embedding model is reachable, a keyword classifier takes over. Verdicts never depend on Gemini.                                                                                                                                                                                             |
| One analysis per case | `claim_case_for_analysis` atomically moves a case from `new`/`error` to `reading`; double clicks get `409`. Runs stuck for 5 minutes can be retried; the daily cron marks them failed.                                                                                                                                                                                          |
| Uploads               | Signed upload URLs to a private bucket (no 4.5 MB Vercel limit). Files are typed by their **first bytes** (PDF, JPEG, PNG, WebP, HEIC only), capped at 20 MB, and deleted as soon as reading ends — on success _and_ on failure.                                                                                                                                                |
| Abuse                 | Per-user hourly limits in Postgres: 10 analyses, 30 letters, 20 new cases. Same-origin check on every mutating route, zod validation, ownership checks, RLS on every table.                                                                                                                                                                                                     |
| Streaming             | Analysis progress is SSE with a 15 s keep-alive; if the browser disconnects the run still finishes and the status column records it (the case page polls it).                                                                                                                                                                                                                   |
| Security headers      | CSP (scripts from self, data only to our Supabase project), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP.                                                                                                                                                                                                                                |
| Observability         | One JSON log line per event with a request id (`x-request-id`), stage outcome and timing; no personal data in logs. Each result stores `engine_version` and `analysis_ms`.                                                                                                                                                                                                      |
| Accounts              | Anonymous by default. **Save with email** links the anonymous session to an email (confirmation link) or sends a magic link to open saved cases on another phone.                                                                                                                                                                                                               |

## Production infrastructure

ClaimBack runs on Vercel, which already provides the reverse proxy, TLS, CDN, load balancing and autoscaling, so there is no Docker, Kubernetes or nginx to maintain. What the app adds on top:

| Concern              | Where                                                                                | What it does                                                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rate limiting**    | `lib/infra/gateway.ts` + `lib/infra/ratelimit.ts`, Postgres `bump_rate_limit_bucket` | Per-IP sliding window by route class (read 120/min, write 30, AI 12) with `RateLimit-*` / `Retry-After` headers, then per-user hourly quotas in Postgres shared by every instance.                                                                 |
| **Caching**          | `lib/infra/cache.ts`, `/api/samples`, `next.config.ts`                               | In-memory LRU + TTL with single-flight loading (embeddings of identical text, sample views, Gemini model list, health checks); HTTP `ETag` → `304`, `s-maxage` + `stale-while-revalidate` on Vercel's CDN. Personal data is `no-store` everywhere. |
| **API gateway**      | `proxy.ts` + `lib/infra/gateway.ts`                                                  | Route table with method allow-lists (`405` + `Allow`), unknown routes `404`, body-size limits (`413`), versioned `/api/v1/*`, request ids, per-IP limits, `Server-Timing`, all before a handler runs.                                              |
| **Circuit breaker**  | `lib/infra/breaker.ts` around Gemini and the embedding function                      | closed → open after repeated failures → half-open trial → closed. While Gemini's circuit is open, new analyses get `503 busy` at once and letters use templates; while the embed circuit is open, the same model runs locally.                     |
| **Service registry** | `lib/infra/services.ts`                                                              | Upstream URLs in one place (`SERVICE_<NAME>_URL` override or derived from the Supabase URL); `/api/health` lists them with their circuit state.                                                                                                    |
| **CI/CD**            | `.github/workflows/ci.yml` + Vercel Git integration                                  | Every push and PR: lint → typecheck → tests → build. Every push to `main` is deployed by Vercel, then CI checks the live `/api/health/ready`.                                                                                                      |

Health endpoints: `GET /api/health` (full report), `/api/health/live` (liveness), `/api/health/ready` (readiness, `503` when the database or storage is down).

## Admin dashboard

`/admin` shows usage and outcomes for the last 7, 30 or 90 days (compared with the period before): cases, success rate, analysis time, amount disputed, daily activity by verdict, rejection reasons, the user journey (started → analysed → letter → sent → escalated), insurers, languages, failures, rate-limit use, recent cases and live system health (dependencies, circuit breakers, caches). It shows **no personal data**: no names, policy numbers, letters or files.

Sign-in uses one password from the server environment (`ADMIN_PASSWORD`, 12+ characters). A successful sign-in sets an httpOnly, `SameSite=Strict` cookie signed with HMAC that lasts 12 hours. Attempts are limited to 8 per minute per IP. Without `ADMIN_PASSWORD` the admin area stays switched off.

## API

Every route is also served under the versioned path `/api/v1/...` (the gateway rewrites it).

| Route                                | Does                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `POST /api/cases`                    | Creates a case; returns signed upload URLs                                                                     |
| `POST /api/cases/:id/analyze`        | Runs the pipeline; streams `reading → checking → writing → done` (SSE)                                         |
| `GET / DELETE /api/cases/:id`        | The case / delete it                                                                                           |
| `POST /api/cases/:id/letter`         | Letter for `{ level, language }`                                                                               |
| `POST /api/cases/:id/complaint`      | Files the complaint by email to the insurer, IRDAI or an Ombudsman office (multipart: payload + up to 3 files) |
| `POST /api/cases/:id/ask`            | Grounded question answering over the case's documents (`{ question, lang }`)                                   |
| `POST /api/cases/:id/ombudsman-form` | The pre-filled Ombudsman complaint form as a PDF                                                               |
| `POST /api/cases/:id/events`         | "I sent it" / "they replied"; returns the next deadline                                                        |
| `GET /api/cases/:id/calendar.ics`    | Calendar reminder                                                                                              |
| `GET/POST /api/cases/:id/letter.pdf` | Letter as PDF (Kannada/Hindi letters use the browser's print-to-PDF, which shapes Indic scripts correctly)     |
| `GET /api/samples/:slug`             | A pre-computed sample case                                                                                     |
| `GET /api/cron/cleanup`              | Daily cleanup and escalation reminders                                                                         |
| `GET /api/health`                    | Full status: dependency checks, circuit states, cache stats, service registry, region                          |
| `GET /api/health/live` · `/ready`    | Liveness · readiness (503 when the database or storage is down)                                                |
| `POST /api/auth/email`               | Requests a rate-limited email link and records anonymous case ownership                                        |
| `GET /auth/confirm`                  | Shows the explicit confirmation page without consuming the email token                                         |
| `POST /auth/callback`                | Verifies the email, creates the session and atomically claims authorized anonymous cases                       |
| `GET /auth/callback`                 | Handles older PKCE links and reports expired or invalid links                                                  |
| `POST /api/admin/login` · `/logout`  | Admin sign-in / sign-out (session cookie)                                                                      |

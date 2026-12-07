# ClaimBack: quality, security and release readiness

Every check below was run and verified, and each one can be repeated with a single command.

## Test layers

| Layer                           | What it covers                                                                                                                                                                                                                                                                                                                                                                                 | Command                                                        | Result                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Static checks                   | TypeScript strict, ESLint; every lint exception states its reason                                                                                                                                                                                                                                                                                                                              | `npm run typecheck && npm run lint`                            | clean                                                              |
| Coverage                        | `lib/` (the engine and server code): 90% statements, 76% branches, 92% lines; rules 99%, classifier 95%, gateway 96%, Gemini client 82%                                                                                                                                                                                                                                                        | `npm run test:coverage`                                        | thresholds enforced in CI                                          |
| Unit + integration              | Rules R1–R8 and deadlines, classifier, the whole analysis pipeline (fake DB, mocked Gemini), API gateway, cache, circuit breaker, rate limiter, complaint recipients, grounded-answer quote checking, Ombudsman form, file sniffing, masking, Gemini retries and model fallback, output validation, email transport, escalation reminders, API guards, health checks, translation completeness | `npm run test:coverage` (Vitest, coverage thresholds enforced) | 211 / 211                                                          |
| Browser journeys                | Home → checker, language switch (EN/ಕನ್ನಡ/हिंदी), mobile menu, sample result → proof → PDF → file a complaint → tracker, Ask panel, checker validation, one-click test-kit load, test-kit filter, My cases, About/Rights/admin redirect, 404                                                                                                                                                     | `npm run test:e2e` (Playwright)                                | all pass on Chromium, Firefox, WebKit (Safari), Pixel 7, iPhone 14 |
| Accessibility                   | axe-core, WCAG 2.1 A/AA: 9 pages, dark theme, Kannada and Hindi, open complaint dialog; keyboard skip link, focus trap and Escape                                                                                                                                                                                                                                                              | part of `test:e2e`                                             | 0 serious or critical                                              |
| Responsive                      | No horizontal overflow on 7 pages × 3 languages × 5 device profiles                                                                                                                                                                                                                                                                                                                            | part of `test:e2e`                                             | pass                                                               |
| Visual regression               | Screenshot baselines for home, sample result, test kit, about                                                                                                                                                                                                                                                                                                                                  | `npm run test:visual`                                          | baselines stored (macOS)                                           |
| End-to-end, live                | 6 claim files through the live site: upload → Gemini → rules → verdict → 2 complaints (demo)                                                                                                                                                                                                                                                                                                   | `npm run test:kit`                                             | 6 / 6 verdicts as expected                                         |
| Security, live                  | Cross-user isolation (API, RLS, storage), CSRF, gateway rules, admin protection, cron secret, security headers, cleanup                                                                                                                                                                                                                                                                        | `npm run test:security`                                        | 35 / 35                                                            |
| Load + stress, live (read-only) | Pages and public API under 20 concurrent users; burst on an AI route must be rate-limited                                                                                                                                                                                                                                                                                                      | `npm run test:load`                                            | see below                                                          |
| Performance                     | Lighthouse, mobile and desktop                                                                                                                                                                                                                                                                                                                                                                 | `npx lighthouse <url>`                                         | see below                                                          |
| Secrets                         | gitleaks over the full git history                                                                                                                                                                                                                                                                                                                                                             | CI (`security` job)                                            | no leaks                                                           |
| Dependencies                    | `npm audit --audit-level=high`                                                                                                                                                                                                                                                                                                                                                                 | CI                                                             | 0 vulnerabilities                                                  |
| Static security analysis        | Semgrep: TypeScript, Next.js, OWASP Top 10, secrets rule packs                                                                                                                                                                                                                                                                                                                                 | CI                                                             | 0 findings                                                         |

## Email and saved-case verification

The current local suite passes 211 unit/integration tests and 171 browser tests (84 intentionally skipped across browser profiles and optional live scenarios). The email confirmation page passes translated accessibility checks in English, Hindi and Kannada on all five browser/device profiles. The deployed callback and database also pass 16 isolated checks via `npm run test:auth:live`, including actual session cookies, fresh-device case rendering, ownership transfer, expiry, replay prevention and retention. Fixtures are cleaned up afterward. See [the email workflow](AUTH.md).

## Measured results

The offline pipeline tests load the four official PDFs for each of the six demo cases. With the embedding service and Gemini writer unavailable, they check the saved verdict, rejection reason, findings, template letter and upload removal. The live kit also checks uploads, sessions and complaint tracking over HTTP.

**Load test (live site, 20 concurrent users, 15 s per phase)**

- Pages: 3,368 requests, 222 req/s, p50 74 ms, p95 167 ms, p99 375 ms, 0 errors.
- Public API: 336 req/s, p95 106 ms; the per-IP limiter refused the excess with 429, never a 5xx.
- Stress: the first run showed that a burst spread across many server instances could slip past the in-memory per-IP limit. Fixed with a durable per-IP limit in Postgres (salted IP hash) on analyse, ask, complaint and create.

**Lighthouse (live, before the fixes in this release)**

| Page                | Mobile perf | Desktop perf | Accessibility | Best practices | SEO |
| ------------------- | ----------- | ------------ | ------------- | -------------- | --- |
| /                   | 78          | 98           | 94            | 100            | 100 |
| /case/sample-strong | 90          | 99           | 96            | 100            | 58  |
| /check              | 91          | 100          | 96            | 100            | 92  |
| /test-kit           | 88          | 100          | 96            | 100            | 92  |

**Lighthouse (live, after the fixes)**

| Page                | Mobile perf                          | Desktop perf | Accessibility | Best practices | SEO |
| ------------------- | ------------------------------------ | ------------ | ------------- | -------------- | --- |
| /                   | 90–97 (LCP 1.6–3.6 s, varies by run) | 99           | 100           | 100            | 100 |
| /case/sample-strong | 89                                   | 99           | 100           | 100            | 100 |
| /check              | 96                                   | 100          | 100           | 100            | 100 |
| /test-kit           | 90                                   | 100          | 100           | 100            | 100 |

Mobile numbers use Lighthouse's simulated slow 4G and 4× slower CPU; desktop LCP is 0.6–0.8 s on every page. Real visitors' LCP, INP and CLS are now recorded and shown in Admin → Monitoring.

Fixes applied:

- **Mobile LCP:** CSS is now inlined (no render-blocking request), and the hero text is painted with the first HTML instead of fading in.
- **SEO:** removed a canonical tag that pointed every page at `/`; sample results are now indexable.
- **Network:** added a preconnect to Supabase.
- **Accessibility:** contrast and ARIA fixes found by axe.
- **Fonts:** the body font uses `display: optional`, so slow first loads never swap fonts late (which delayed LCP).

## Problems these checks found (all fixed)

1. Safari-only failure when served over plain http (CSP `upgrade-insecure-requests`); affects local testing only. Tests build with `CSP_ALLOW_HTTP=1`.
2. Supabase limited anonymous sign-ins to 30 an hour per IP, so judges sharing a venue network could be locked out. Raised to 500.
3. Accessibility issues found by axe:
   - faint scroll-reveal words (now 45% minimum opacity, with full text for screen readers);
   - a prohibited `aria-label`;
   - dimmed complaint steps that used opacity;
   - low-contrast stamp text;
   - a non-focusable scrolling code block.
4. A canonical URL that collapsed every page into `/`.
5. The per-instance rate limiter could be bypassed by spreading a burst across instances (see load test).

## Monitoring in production

- **Real-user monitoring:**
  - Core Web Vitals (LCP, INP, CLS, FCP, TTFB) and browser errors from visitors' browsers (`components/layout/Telemetry.tsx` → `/api/telemetry`).
  - Anonymous: no user id, no query strings, case ids replaced, messages masked. Kept 30 days.
  - Shown in **Admin → Monitoring**: 75th percentile per metric against Google's thresholds, plus recent errors.
- **Health:**
  - `/api/health`: dependencies, circuit breakers, caches, email transport.
  - `/api/health/live` and `/api/health/ready`; CI checks `ready` after every deploy.
- **Server logs:** structured JSON with request ids and no document text (Vercel logs).

## Release checklist

**Functionality**

- [x] All critical user journeys work (browser tests, 5 browsers)
- [x] Unit and integration tests pass
- [x] Playwright end-to-end tests pass
- [x] No open release-blocking defects

**Security**

- [x] Authentication and authorization verified
- [x] Database RLS tested across users
- [x] File uploads and API inputs validated
- [x] Secrets and sensitive logs audited

**Performance**

- [x] Production Lighthouse baseline measured
- [x] Core Web Vitals checked on mobile (and monitored for real users)
- [x] Queries indexed; functions co-located with the database (Mumbai)
- [x] Expected traffic load tested safely (read-only, rate limits verified)

**Production**

- [x] Production build succeeds
- [x] Preview deployments per branch on Vercel; the production deploy is checked after release
- [x] Environment variables configured as Vercel secrets
- [x] Rollback: every deploy is kept on Vercel and can be promoted back instantly
- [x] Monitoring: health checks, real-user vitals and errors, structured logs

**Reliability for judging**

- The official test-kit PDFs, when byte-identical (SHA-256), reuse an earlier live Gemini reading, so the free-tier quota can't block judges. The rules engine and verdict still run live; any other file is read live.
- If Gemini is momentarily over quota, the checker retries by itself (20-second countdown, up to 3 times) with the files still held in the browser.

**Known limits and next steps**

- **Backups:** Supabase takes daily backups, but a restore hasn't been rehearsed.
- **Error alerting:** errors are recorded and shown in the admin, but nothing notifies anyone (no email or Slack alert yet).
- **Visual baselines:** they're macOS-specific, so CI runs the functional browser tests only.
- **Gemini quota:** the free tier limits how many analyses can run per minute.
- **Coverage:** thin wrappers over the Supabase SDK, the admin statistics and the client-side language store have no unit tests; they're exercised by the browser and live security tests instead.

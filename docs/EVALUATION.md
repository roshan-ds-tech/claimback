# Where to look: a reviewer's map

For each judging parameter, the files that show it and the command that checks it. Measured results are in [QA.md](QA.md); the security model is in [../SECURITY.md](../SECURITY.md).

## Code quality

| Look at                              | Why                                                                                                            |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `lib/engine/rules.ts`                | The verdict engine: pure functions, no I/O, each rule (R1–R8) and deadline (D1–D2) named and commented         |
| `lib/engine/pipeline.ts`             | The whole analysis as one readable sequence: read → classify → find clauses → decide → explain                 |
| `lib/gemini/client.ts`               | Every Gemini call goes through one wrapper (`generate`) with timeouts, retries, fallback and a circuit breaker |
| `lib/infra/env.ts`                   | Environment validated once with zod; a missing optional key turns a feature off instead of crashing            |
| `proxy.ts`, `lib/infra/gateway.ts`   | One API gateway: method/route allow-list, body limits, rate limits, request ids                                |
| `eslint.config.mjs`, `tsconfig.json` | Next.js + TypeScript lint rules, TypeScript `strict`                                                           |

`npm run check` runs lint, typecheck, unit tests with coverage thresholds, and the production build.

## Security

| Look at                                      | Why                                                                               |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `supabase/migrations/`                       | Row-level security policies on every table, private `uploads` bucket              |
| `lib/infra/api.ts`                           | `guard()`: same-origin check, session, case ownership; per-user and per-IP limits |
| `lib/infra/filetype.ts`, `lib/infra/mask.ts` | Files typed by their bytes; Aadhaar and phone numbers masked before saving        |
| `next.config.ts`                             | Content-Security-Policy and security headers                                      |
| `scripts/security-check.ts`                  | 35 live attack checks (`npm run test:security`)                                   |
| `.github/workflows/ci.yml`                   | gitleaks, `npm audit`, Semgrep on every push                                      |

## Efficiency

| Look at                                      | Why                                                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `vercel.json`                                | Functions in Mumbai (`bom1`), next to the database                                                               |
| `lib/infra/cache.ts`, `lib/infra/breaker.ts` | TTL caches (samples, health, model list) and circuit breakers that fail fast instead of queueing                 |
| `lib/gemini/`                                | Temperature 0, minimal thinking, one read per case; big files through the Files API                              |
| `lib/engine/testkit-cache.ts`                | The judges' test-kit PDFs (byte-identical) reuse an earlier live reading, so judging never waits on the AI quota |
| `scripts/load-test.ts`                       | `npm run test:load`: 222 req/s, p95 167 ms, abuse refused with 429                                               |

## Testing

| Look at                                                          | Covers                                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `tests/engine/rules.test.ts`                                     | Every rule and deadline, including edge cases                                                           |
| `tests/engine/pipeline.test.ts`                                  | The full analysis with a fake database and mocked Gemini                                                |
| `tests/gemini/gemini.test.ts`                                    | Model fallback on quota, retry without thinking, 5xx retries, output validation                         |
| `tests/infra/*.test.ts`, `tests/i18n/translations.test.ts`       | Email transport, escalation reminders, API guards and IP limits, logs, health, translation completeness |
| `tests/infra/gateway.test.ts`, `tests/appeal/complaints.test.ts` | Gateway, cache, breaker, rate limiter, complaint recipients                                             |
| `e2e/journeys.spec.ts`                                           | User journeys on 5 browsers and devices                                                                 |
| `scripts/run-testkit.ts`                                         | 6 claim files end to end on the live site (`npm run test:kit`)                                          |

## Accessibility

| Look at                                                           | Why                                                                                                                |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `e2e/a11y.spec.ts`                                                | axe WCAG 2.1 AA on 9 pages, dark theme, Kannada and Hindi, the open dialog; keyboard skip link, focus trap, Escape |
| `components/nav/Nav.tsx`                                          | Skip link, labelled controls, compact menu                                                                         |
| `components/result/ComplaintDialog.tsx`                           | Modal dialog with focus management                                                                                 |
| `components/result/AskPanel.tsx`, `components/hooks/useSpeech.ts` | Voice questions and read-aloud for people who find reading hard                                                    |
| `app/globals.css`                                                 | `prefers-reduced-motion`, visible focus rings, contrast-checked colours                                            |

## Problem statement alignment

| Look at                                                                               | Why                                                                                              |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [/test-kit](https://claimback-plum.vercel.app/test-kit)                               | 6 messy claim files (letter, policy, discharge summary, hospital bill) with the expected verdict |
| `lib/gemini/extract.ts` (`EXTRACT_PROMPT`)                                            | Unstructured documents → structured facts with exact quotes                                      |
| `lib/engine/rules.ts`, `lib/engine/classify.ts`                                       | Verification: rules and a classifier decide, not the language model                              |
| `lib/appeal/complaints.ts`, `lib/appeal/ombudsman-form.ts`, `lib/appeal/reminders.ts` | Actions: complaints to the insurer, IRDAI and Ombudsman, the filled form, reminders              |
| [README: Problem statement alignment](../README.md#problem-statement-alignment)       | The challenge wording mapped to features                                                         |

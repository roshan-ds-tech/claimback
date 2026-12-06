# Security policy

## Reporting a vulnerability

Please email **dhinakarans9080@gmail.com** with the steps to reproduce. Don't open a public issue for security problems. You'll get a reply within 3 days.

## What protects users' data

| Area             | Protection                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Access           | Anonymous Supabase sessions; row-level security on every table, so a user can only read their own cases                                 |
| Files            | Private bucket, upload through short-lived signed URLs, type checked by the file's first bytes, deleted as soon as Gemini has read them |
| Personal numbers | Aadhaar and phone numbers masked before anything is saved; logs never contain document text                                             |
| Requests         | Same-origin check on every change (CSRF), body size limit, method and route allow-list in `proxy.ts`                                    |
| Abuse            | Per-user and per-IP hourly limits in Postgres (IP stored only as a salted hash), plus in-memory gateway limits                          |
| Browser          | Strict Content-Security-Policy, `frame-ancestors 'none'`, HSTS, `nosniff`, no `X-Powered-By`                                            |
| Admin            | Password login with a signed, expiring HTTP-only cookie; forged cookies are rejected                                                    |
| Secrets          | Only in environment variables (Vercel); `.env.local` is git-ignored; gitleaks scans the full history in CI                              |

## How it's checked

- `npm run test:security`: 35 live checks (cross-user access through the API, Postgres and storage; CSRF; gateway rules; admin; cron secret; headers).
- CI on every push: gitleaks, `npm audit --audit-level=high`, Semgrep (TypeScript, Next.js, OWASP Top 10, secrets).

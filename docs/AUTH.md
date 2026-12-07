# ClaimBack email and case storage

Visitors can analyze a claim without signing up. Supabase assigns an anonymous user ID, and the private case and its findings, letters and events belong to that ID. The browser cookie is the access mechanism; clearing it before saving an email makes those anonymous cases inaccessible. Anonymous cases expire after 30 days. Verified email accounts retain their cases until the user deletes them.

## Saving and opening cases

1. **Save with email** calls `/api/auth/email` with the current session cookie. The server verifies that session with Supabase, validates the email, checks the origin, and limits requests per user and IP.
2. For an anonymous visitor, the server records a one-hour, random handoff capability bound to the current owner and requested email. Only its SHA-256 hash is stored. A resend replaces that owner's previous capability, so use the latest email.
3. Supabase sends a passwordless email. A new email account can be created by Save; the existing-account button uses `shouldCreateUser: false`. No current session or case owner changes when the email is requested.
4. The branded template links to `/auth/confirm` with a token hash and the optional handoff. Merely loading the page does not consume the token, preventing email scanners from using it. The user explicitly submits **Confirm and open my cases**.
5. `/auth/callback` verifies the one-time token with Supabase and writes the session cookies on that device. This does not require the original phone's PKCE verifier.
6. The server-only `claim_email_cases` transaction checks the verified destination email, source anonymity, expiry and capability. It transfers that anonymous owner's cases once and consumes the capability. Existing cases in the destination account remain. Related records still follow their case ID and its ownership policies. Source and unrelated accounts can no longer read the moved cases.
7. The cases page loads with the new session. All subsequent checks belong to the verified account. Sign out affects only this device. Signing in with the same email on another device shows the same cases.

Verified accounts cannot transfer their cases by typing a different email address. Ownership never comes from user-editable metadata. Direct browser access to handoffs and the transfer RPC is revoked. RLS remains enabled on the handoff table with no client policies by design.

Expired, used or invalid links show recovery instructions instead of silently appearing to sign in. A failed transfer keeps the verified session and tells the user to retry Save from the original device. Database failures show an error rather than a misleading empty list.

## Deployment

Apply `supabase/migrations/20261207025903_case_email_handoffs.sql`, then deploy the app before changing email templates. With an authenticated Supabase CLI, review `supabase config diff --remote=<project-ref>` and use `supabase config push --remote=<project-ref> --yes`. The config enables email confirmations, adds the confirmation URL allowlist and points to the three checked-in templates in `supabase/templates/`. Existing remote SMTP credentials are omitted and retained.

The sign-in and signup templates use `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`. The application always supplies `/auth/confirm?next=/cases` plus any handoff. The email-change template uses a fixed confirmation URL and `type=email_change`. Do not replace these with `{{ .ConfirmationURL }}`: that returns to browser-specific PKCE and permits scanners to consume the token. Keep provider link tracking off.

Email clients usually block custom web fonts. The templates declare ClaimBack's Bricolage/Atkinson families with readable Arial fallbacks and use the site's cream, black and yellow palette. They include no documents, medical details, tracking pixels or external assets.

## Verification

Unit tests cover request rate/origin guards, SMTP failures, verified-account switching, callback errors and transfer failures. Browser tests check all three languages, non-consuming GETs, recovery links, private response headers and WCAG AA accessibility across five browser/device profiles. Live isolated checks cover cross-device token verification, ownership isolation, reassignment denial, server-only RPC permissions, expiry, replay, parent/child access and retention. Test users and their cases are removed afterward.

Run the optional isolated live check against a running instance with `ALLOW_LIVE_AUTH_TESTS=1 AUTH_TEST_ORIGIN=http://localhost:3102 npm run test:auth:live`. It requires the local public and service-role Supabase settings, creates only disposable test users/cases, generates verification links without sending email, checks the actual HTTP callback/session cookies and case rendering, then removes its fixtures.

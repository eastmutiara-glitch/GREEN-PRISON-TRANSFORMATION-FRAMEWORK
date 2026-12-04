# Ticket 18 code review: v1.1 security pass

**Reviewer:** a fresh Claude Sonnet session, given the code and the security checklist cold (4 Dec 2026). It reviewed the whole app's sign-in, roles and database code, not only the ticket's diff.
**This is a same-vendor review** (Claude reviewing Claude's code). Decision D3 prefers a reviewer from another company (ChatGPT Codex); that review is still open and is the owner's to arrange.

It found no high-severity issues. It confirmed that every action and route checks the role first, that `/api/auth` passes through only "get session" and "sign out", that a disabled or demoted user loses access on the next request, that there are no open redirects, and that refused calls touch neither the database nor Neon's admin API.

## Findings and what was done

| # | Severity | Finding | Response |
| --- | --- | --- | --- |
| 1 | Medium | The set-password link's address was built from request headers (`Host`, `X-Forwarded-Host`) | **Fixed.** On Vercel the address comes from Vercel's own settings (production address, or the preview's branch address); off Vercel only localhost is accepted. Tested with forged headers |
| 2 | Medium | The smoke test refused only one production address and would type the admin password into any other page | **Fixed.** It now runs only on localhost or on the exact https address in `SMOKE_ALLOWED_ORIGIN`, and only with `SMOKE_CONFIRM_DEV_DB=1` |
| 3 | Medium | Role tests: the scan missed other export styles and files outside three folders; the checklist overstated what the doubles cover | **Fixed and documented.** The scan now covers the whole repository, `export const`, `export { }`, inline `"use server"`, and route files anywhere under `app/`. The checklist now says what the matrix does not cover |
| 4 | Low | Sign-in limit read generic forwarded-for headers; lockout trade-off not stated | **Fixed and documented.** Only Vercel's own header is read. Lockout is risk R4 in the checklist |
| 5 | Low | The reset token stays in the address bar and history | **Fixed.** The page removes it once it opens; the token stays only in the form |
| 6 | Low | No HSTS; the content security policy does little beyond framing | **Fixed in part.** HSTS added; `base-uri`, `form-action` and `object-src` added. A full script policy needs per-request nonces in Next.js and is left for later |
| 7 | Low | A failed Neon flag change after a demotion leaves Neon's admin flag in place | **Documented** as risk R5. The app already shows a warning, and the app role decides access in this app |
| 8 | Low | Logs could include an email from auth-service messages, or text from AI errors | **Fixed.** Emails are removed before logging; AI errors log only their type and status |
| 9 | Low | The AI route relied on SameSite cookies alone | **Fixed.** It also refuses requests the browser marks as cross-site (tested) |
| 10 | Low | Paths with a file extension skip the proxy | **Answered.** The proxy is only the first gate; no page or route answers on such a path, and each one checks the session itself |

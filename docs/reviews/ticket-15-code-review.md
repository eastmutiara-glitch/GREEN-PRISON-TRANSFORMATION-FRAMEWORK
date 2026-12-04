# Ticket 15 code review: staff sign-in with roles

**Reviewer:** a fresh Claude Sonnet session, given the diff and the spec cold (4 Dec 2026).
**This is a same-vendor review** (Claude reviewing Claude's code), a weaker check than the different-vendor review that decision D3 prefers. Ticket 18 still includes an independent review.

The reviewer ran the tests, typecheck and lint, and read the `@neon/auth` SDK source. It made no changes.

## Findings and what was done

| # | Severity | Finding | Response |
| --- | --- | --- | --- |
| 1 | High | The Neon Auth URL is public, so password guessing sent straight to it skips the app's rate limit | **Answered, not fixable in the app.** Documented as a known limit (ARCHITECTURE.md D6/D7 update, README). Mitigations: passwords of 12+ characters, sign-up off on every branch, ask Neon about its limits and consider a firewall rule or IP allowlist before real data (D8) |
| 2 | Medium | Check-then-act race: parallel attempts all saw zero failures | **Fixed.** Each attempt is written (as a failure) before Neon Auth is asked, then counted; a success is marked afterwards |
| 3 | Medium | Five bad guesses from anyone locked a colleague out | **Fixed.** Limits are now 5 per email and address pair, 20 per address, 50 per email from anywhere |
| 4 | Low | Address headers can be forged outside Vercel | **Fixed.** Prefers `x-vercel-forwarded-for`; ignores the headers unless running on Vercel |
| 5 | Medium | Creating an account was not atomic; an orphan could keep Neon's admin flag | **Fixed.** Accounts are created with Neon's plain "user" role; the admin flag is added only after the app role is saved; if saving the role fails, the new account is removed |
| 6 | Medium | Two admins could demote each other and leave none | **Fixed.** The last enabled admin cannot be demoted or disabled. A narrow race remains (no transactions over HTTP); a one-line SQL recovery step is documented |
| 7 | Low | Setting a role accepted any user id | **Fixed.** The account must exist in Neon Auth first |
| 8 | Low | A disabled account stayed valid for up to 60 s (session cookie cache) | **Fixed.** Every request reads the role and the disabled flag live from the database |
| 9 | Low | Record editing and demo reset are only hidden in the UI | **Accepted until ticket 16.** Records still live in each browser; there is no server action to protect yet. Ticket 16 must add server checks |
| 10 | Low | Layouts do not re-run on client navigation | **Answered.** Every data read and action checks again on the server (`admin/users/page.tsx` does); rule kept for later tickets |
| 11 | Low | Whole error objects were logged | **Fixed.** Logs keep only the error's name, code and status, never form data |

## Test gaps raised, and what was added

Added: the three limits, parallel attempts, the Vercel-only address rule, live role and disabled lookups, admin counting, create-then-role ordering, clean-up when the role cannot be saved, last-admin protection, unknown accounts, and password reset by an admin. Not added: the proxy itself and the sign-in action end to end. Those were checked by hand on a Vercel preview with test accounts on the Neon `dev` branch (signed-out redirects, wrong password message, admin, officer and director access, blocked `/api/auth` paths, self-demotion refusal).

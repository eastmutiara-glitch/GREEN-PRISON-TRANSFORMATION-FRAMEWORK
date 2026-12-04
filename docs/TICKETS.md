# Tickets: GREENPRISON AI MVP

Each ticket follows *Build With Me* 4.6: one outcome, acceptance criteria, what is out of scope, what data it touches, and the risk. The architecture is in [`ARCHITECTURE.md`](../ARCHITECTURE.md) (section 14 has the same list in short form).

**Definition of done (every ticket):** it works in the browser (screenshot), tests cover the main path and at least one failure path, inputs are validated, errors are helpful, there are no secrets in the code or browser, it has been reviewed, and it is committed with a clear message.

## Build tickets

| # | Outcome | Acceptance criteria | Out of scope | Data touched | Risk | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Project set up | Next.js App Router, strict TypeScript, Tailwind, UI components, Vitest, `AGENTS.md`, `.env.example` | Features | None | Low | Done |
| 2 | Records have one checked shape | Types, Zod rules for every brief validation rule, 28 synthetic days marked demo | UI | `data/demo.json` | Demo data mistaken for real: labelled | Done |
| 3 | KPIs calculated in code | Five KPI functions, N/A rules, simulator formulas; 30% of 760 = 228 prevented, 532 remaining | AI | Reads records | Wrong maths: unit tests | Done |
| 4 | Records survive a refresh | localStorage save and load, recovery from bad data, works with storage off | Shared database | Browser storage | Data loss: backup key, notices | Done |
| 5 | Officers can find every page | Sidebar and mobile menu, demo banner on every page, 404 and error pages | Sign-in | None | Low | Done |
| 6 | Director sees performance | Five KPI cards, trend vs 760 kg baseline, category chart, prevention apart from diversion, latest insight | Multiple institutions | Reads records | Misleading figures: labels, N/A | Done |
| 7 | Officer records a day | Add, edit, delete with confirmation, reset to sample data, clear messages | Bulk import | Writes records | Bad data: Zod rules | Done |
| 8 | Director tests a target | Instant results, assumptions shown apart, savings unset until a cost is entered | AI | None | Over-claiming savings: notes | Done |
| 9 | Director gets advice | Server route off unless configured; preset questions only; size and shape checks; safe errors; labelled rule-based example | Free-text chat | Aggregated metrics only | Cost and misuse: D1 option A | Done |
| 10 | Anyone can run and check it | README, browser smoke test, bundle secret check | Deployment | None | Low | Done |

## Release and v1.1 tickets

v1 goes online first, still using browser storage. Then the database (Neon) and staff sign-in are added (v1.1, see ARCHITECTURE.md section 15). The officer user test runs on v1.1, because that is the version they would really use. Open decisions are listed in ARCHITECTURE.md section 11.

| # | Outcome | Acceptance criteria | Out of scope | Data touched | Risk | Needs | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 11 | Code checked by an independent reviewer | Reviewer reads code and spec cold; every finding fixed or answered | — | — | Same-vendor review is weaker | D3 | Done ([report](reviews/ticket-11-code-review.md)) |
| 12 | Code stored on GitHub | Full history pushed to the owner's public repo; no secrets or prison data; `.env.example` present | — | — | Public repo: nothing sensitive may be added | D4 | Done |
| 13 | v1 online for review | Vercel preview with `AI_LIVE_ENABLED=false`; laptop and phone; smoke test 24/24; a deliberate error reaches Vercel logs; mockups at `/mockups/index.html` | Database, sign-in | None (browser storage) | Mistaken for live system: demo banner | Owner imports repo to Vercel | Done 3 Dec 2026: live and public at https://greenprison-ai.vercel.app (production alias from `main`); smoke test 24/24 on the live site; Vercel-log error check not yet done |
| 14 | Database ready | Neon project `greenprison-ai` (Singapore), created directly in Neon, not via the Vercel integration; `DATABASE_URL` only on Vercel (Production = Neon `main`, Preview/Development = one shared Neon `dev` branch); Drizzle schema as first generated, reviewed migration; seed loads 28 demo days marked demo into `dev` only (production waits for ticket 16); brief.md updated (D9) | Moving pages to the database; seeding production; `user_roles` (ticket 15, D6) | New tables, demo rows on `dev` | Secret leak; wrong schema: review before migrate, never `drizzle-kit push` | D5, D9 | Done 4 Dec 2026 (PR #3): migration `0000_init` and 28 demo days applied to Neon `dev` (backup branch `dev-before-0000-init` taken first); `main` untouched; Sonnet review done (same-family, weaker than D3), findings fixed |
| 15 | Only staff can get in | Sign-in page, no public sign-up; admin creates users and roles (officer, director, admin); every page and action checks session and role on the server; sign-in attempts rate-limited | Password reset by email unless the provider includes it | Users, sessions | Broken access control: role tests on every route | D6, D7 | Built 4 Dec 2026, in review (pull request open). Neon Auth on `dev` only, sign-up off; migration `0001` (`user_roles`, `sign_in_attempts`) applied to `dev` after backup branch `dev-before-0001-staff-roles`; `main` untouched. Preview env vars set. Tested on a preview with test admin, officer and director accounts on `dev`. Same-vendor Sonnet review: findings fixed or answered ([report](reviews/ticket-15-code-review.md)). Release needs the owner: Neon Auth and migration `0001` on `main`, production env vars, first admin |
| 20 | Officers can use the app in English or Bahasa Malaysia | Visible EN / BM switch on the sign-in page, sidebar and mobile header; choice remembered in this browser (cookie, one year) and used by server pages and messages; every screen, chart label, sign-in and staff-account message, demo-data label and the rule-based example in both languages; title GREEN PRISON DASHBOARD / DASHBOARD PENJARA HIJAU, centred; English stays the default; tests check both languages have the same texts | Live AI answers in Bahasa Malaysia; saving the choice in the user's account (needs a database column, could follow ticket 16); renaming the repository or Vercel project | Preference cookie `gp-lang` only (no personal data) | Wrong or Indonesian wording: native speaker review of the terms in [translation-review.md](translation-review.md) | Owner request 4 Dec 2026 | Built 4 Dec 2026 on top of ticket 15, in review (pull request open) |
| 16 | Records shared across devices | Data Entry and Dashboard use Postgres via server actions; Zod on the server; write needs officer or admin; unique date constraint; who and when recorded on each change; demo reset admin-only and demo rows only | Bulk import, other institutions | `daily_records` | Data loss: branch before migrations, confirm deletes | Tickets 14, 15 | Not started |
| 17 | Insights shared, AI use limited | Latest insight stored in Postgres with stale detection; per-user AI request limit counted in Postgres | Choosing the model (D2) | `insights`, `ai_requests` | AI cost: limit plus spending cap; live AI off until D2 | Ticket 16 | Not started |
| 18 | v1.1 is safe to test | Security checklist re-run; role tests for every route; smoke test signs in and passes on a preview; independent review fixed | New features | — | — | Ticket 17, D3 | Not started |
| 19 | Real officer can use it | A Food Management Officer signs in and does three tasks on the v1.1 preview (record a day, explain the five KPIs, run a 30% scenario); findings written down | Real prison data | Demo data only | — | Ticket 18 | Not started |
| 19a | Officer's findings handled | Each finding fixed or a decision recorded; smoke test passes again | — | — | — | Ticket 19 | Not started |

Production deployment comes after 19a, and only with the owner's approval. Real Kajang data waits for written Department approval (D8). Live AI stays off until a model is chosen (D2).

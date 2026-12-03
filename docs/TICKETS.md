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

## Release tickets

| # | Outcome | Acceptance criteria | Needs | Status |
| --- | --- | --- | --- | --- |
| 11 | Code checked by an independent reviewer | Reviewer gets the code and spec cold; every finding fixed or answered | D3 | Done (fresh-session review, weaker same-vendor check; see [`docs/reviews/ticket-11-code-review.md`](reviews/ticket-11-code-review.md)). Codex review can be added |
| 12 | Code safely stored on GitHub | Full history pushed to the owner's public repo `GREEN-PRISON-TRANSFORMATION-FRAMEWORK`; no secrets or prison data; `.env.example` present | D4 | Done |
| 13 | Preview online and checked | Imported to Vercel with `AI_LIVE_ENABLED=false`; opens on laptop and phone; smoke test 24/24 on the preview; a deliberate error reaches Vercel logs | Ticket 12 | Not started |
| 14 | Real officer can use it | A Food Management Officer does three tasks on the preview (record a day, explain the five KPIs, run a 30% scenario); findings written down | Ticket 13 | Not started |
| 14a | Officer's findings handled | Each finding fixed or a decision recorded; smoke test passes again | Ticket 14 | Not started |

Production deployment comes after 14a, and only with the owner's approval. Live AI stays off until a model is chosen (D2) and a supervised demo is planned (D1).

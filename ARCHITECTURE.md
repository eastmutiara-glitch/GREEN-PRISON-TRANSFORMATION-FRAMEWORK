# ARCHITECTURE.md — GREENPRISON AI (MVP v1)

**Status:** Build tickets 1 to 10 are done and tested in a workspace. Release tickets 11 to 14 have not started. Nothing has been pushed or deployed.
**Last updated:** 3 Dec 2026. Tickets and architecture aligned. Section 3 matches the built code.
**Inputs:** `brief.md` (what we build), *Build With Me* chapters 2.2, 4.3, 4.4, 4.5 and 4.6 (how we build it), and the dashboard mockup (visual style only).
**Rule for this document:** it places every item in the brief. It adds nothing the brief does not ask for. Gaps are listed in section 11.

> This MVP shows that the idea is feasible. It is not approved for live prison operations. All figures in it are demonstration data or labelled assumptions.

---

## 1. System at a glance

```
┌──────────────── BROWSER (the user's device, untrusted) ─────────────────┐
│                                                                         │
│  Pages:  /  (Dashboard)   /data-entry   /ai-advisor   /simulator        │
│                │               │              │             │          │
│                └────── shared record store (React) ─────────┘          │
│                               │                                         │
│                     localStorage  "gp.records.v1"                       │
│                     bundled seed  data/demo.json                        │
│                                                                         │
│  lib/calculations.ts  (KPIs, baseline comparison, simulator maths)      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  POST /api/insights  (aggregated metrics only)
════════════════════════════════╪═══════════  trust boundary  ════════════
┌───────────────────────────────▼──────── SERVER (Vercel function) ───────┐
│  app/api/insights/route.ts                                              │
│   1. Live-AI switch (AI_LIVE_ENABLED)        off → 503 "unavailable"    │
│   2. Size limit + Zod validation             bad → 400                  │
│   3. Rate limit (see section 11, D1)         over → 429                 │
│   4. Call OpenAI with fixed system prompt + metrics, capped output      │
│   5. Validate the reply's shape              bad → 502                  │
│   6. Safe error: user sees message + ref; detail goes to Vercel logs    │
│  Secrets: OPENAI_API_KEY (server-only env var)                          │
└───────────────────────────────┬─────────────────────────────────────────┘
                                ▼
                         OpenAI API (outside service)
```

There is one server route. Everything else runs in the browser. There is no database, no sign-in and no user accounts. All of these are out of scope in the brief.

---

## 2. Brief → architecture map

| Brief says | Architecture answer | Runs where |
| --- | --- | --- |
| US01 to US03: record waste, recovery and training | `/data-entry` form, one record per date, add, edit and delete | Browser |
| Records persist; reset to sample data | `lib/storage.ts`, localStorage with versioned key, seed from `data/demo.json` | Browser |
| US04: five KPIs | `KpiCards` reading `lib/calculations.ts` | Browser |
| US05: trends and category breakdown | `WasteTrendChart` (daily vs 760 kg baseline), `CategoryChart` | Browser |
| Recalculate on record or date change | Every view derives from `records` + `dateRange`; nothing is cached | Browser |
| US06: AI insights | `/ai-advisor` → `POST /api/insights` → OpenAI | **Server** |
| Latest insight on the dashboard; stale when data changes | Insight saved with a fingerprint of the data it used; compared on each render | Browser |
| US07: simulate targets | `/simulator`, pure functions, no AI call | Browser |
| KPI logic in TypeScript, not the AI | `lib/calculations.ts` with unit tests; the AI only receives the results | Browser (shared code) |
| Rule-based example when there's no API key | `lib/ruleBasedInsights.ts`, always labelled "Example, not live AI" | Browser |

---

## 3. Folder structure

```text
brief.md                  scope (unchanged)
ARCHITECTURE.md           this file
AGENTS.md                 house rules for the coding agent (CLAUDE.md points here)
README.md                 install, configure, demo reset, checks, deploy
.env.example              placeholders only
app/
  layout.tsx              sidebar navigation, demo banner, storage notices
  page.tsx                Dashboard
  data-entry/page.tsx
  ai-advisor/page.tsx
  simulator/page.tsx      inputs and results in one page component
  api/insights/route.ts   the only server route (GET: is live AI on? POST: insights)
  not-found.tsx, error.tsx  friendly error pages
components/
  ui/                     shadcn-style components, written by hand (the shadcn registry
                          was blocked from the build machine): Button, Card, Input, Badge,
                          ConfirmDialog (Radix AlertDialog)
  layout/                 Sidebar, DemoBanner, PageHeader, StoreNotices
  dashboard/              KpiCards, WasteTrendChart, CategoryChart, InsightPanel, DateRangeFilter
  data-entry/             RecordForm, RecordTable (delete and reset use ConfirmDialog)
  loading.tsx             skeleton shown until browser data is read
lib/
  types.ts                shared types
  assumptions.ts          baseline, emissions factor, simulator defaults, each labelled
  validation.ts           Zod schemas (used in the browser AND on the server)
  calculations.ts         KPIs, baseline comparison, simulator, aggregation for AI
  date-range.ts           date-range presets
  storage.ts              localStorage read and write, recovery
  store.tsx               React context + useStore hook
  fingerprint.ts          stable hash of the data an insight was made from
  insights-schema.ts      AI request schema, preset questions, output JSON schema
  insights-server.ts      server-only AI pipeline (checks, OpenAI call, safe errors)
  rule-based-insights.ts  labelled offline example
  format.ts               rounding for display only (kg, t, RM, %, tCO2e)
data/
  demo.json               28 synthetic days, marked demo
scripts/
  generate-demo.mjs       rebuilds data/demo.json (seeded, reproducible)
  smoke.mjs               browser smoke test, 24 checks (book 4.12)
  check-bundle.mjs        fails if a secret reaches the browser bundle
tests/
  calculations.test.ts
  validation.test.ts
  storage.test.ts
  insights-route.test.ts
```

---

## 4. Data model (`lib/types.ts`)

One record per date. Quantities are numbers in kg or RM. A missing optional value is `null`, never a silent `0` (brief section 4).

```ts
type ISODate = string;               // "2026-11-01", one record per date

interface DailyRecord {
  id: string;                        // random id, for editing
  date: ISODate;
  // Food waste generated (kg), all required, >= 0
  vegetablePrepKg: number;
  fishPrepKg: number;
  riceKg: number;
  leftoverVegKg: number;
  // Recovery (kg)
  compostedKg: number;               // food waste composted, >= 0
  otherFoodRecoveryKg: number;       // other verified food recovery, >= 0
  recyclablesKg: number | null;      // non-food recyclables, reported separately
  // Finance (RM), optional
  avoidedExpenditureRm: number | null;    // documented only
  interventionCostRm: number | null;      // incremental costs
  // Training: aggregate count of NEWLY trained inmates, whole number
  newlyTrainedInmates: number | null;
  isDemo: boolean;                   // true for seed data
  updatedAt: string;
}

interface StoredState {                  // what goes into localStorage
  schemaVersion: 1;
  records: DailyRecord[];
  lastInsight: SavedInsight | null;
}

interface SavedInsight {
  source: "live-ai" | "rule-based-example";
  createdAt: string;
  dataFingerprint: string;           // stale if this no longer matches
  question: PresetQuestionId | null;
  findings: string[];
  recommendations: string[];
  limitations: string[];
}
```

Total food waste for a day is **always calculated** from the four categories. It is never typed in or stored.

**No personal data.** There is no field for names, IDs or any inmate detail. Training is a single number per day.

---

## 5. Validation rules (`lib/validation.ts`, Zod)

The same schemas run in the form, as hints, and again on the server for the AI route, as the real check (book 2.2).

| Rule | Message shown |
| --- | --- |
| Every kg/RM value is finite and ≥ 0 | "Enter a number of 0 or more." |
| Date is a valid date, not in the future | "Choose a valid date, not in the future." |
| Date is not already used by another record | "A record for this date already exists. Edit that record instead." |
| composted + other recovery ≤ total food waste | "Food recovered cannot be more than food waste generated that day." |
| Training count is a whole number ≥ 0 | "Enter a whole number of inmates." |
| Upper sanity limit per field (e.g. 100,000 kg) | "This looks too large. Please check the value." |

Recyclables are not part of the food-recovery check, because they are not food (brief section 3).

---

## 6. Calculations (`lib/calculations.ts`)

Pure functions. Full precision inside; rounding only in `lib/format.ts`. Every function takes `records` already filtered to the selected date range.

| Function | Definition (from brief section 4) | Empty or missing data |
| --- | --- | --- |
| `totalFoodWasteKg(r)` | sum of the 4 categories | — |
| `wasteDivertedKg(rs)` | Σ (composted + otherFoodRecovery) | 0 records → "No data" |
| `recoveryRatePct(rs)` | diverted ÷ total food waste × 100 | denominator 0 → **N/A** |
| `netCostSavingsRm(rs)` | Σ avoided − Σ intervention cost | any record in range missing either value → **N/A ("incomplete financial inputs")**; negative = net cost |
| `emissionsAvoidedT(rs, factor)` | diverted kg ÷ 1000 × factor | labelled "gross illustrative landfill estimate" |
| `inmatesTrained(rs)` | Σ newlyTrainedInmates | all null → "No data" |
| `averageDailyWasteKg(rs)` | Σ total ÷ number of recorded days | 0 days → N/A |
| `preventionVsBaselineKg(rs)` | 760 − average daily waste | shown separately from diversion, never added to it |
| `simulate(inputs)` | the 5 simulator formulas in brief section 4 | avoidable cost unset → savings show "Enter an assumption" |
| `aggregateForAI(rs)` | totals, category shares, weekly averages, KPI values | sends no raw daily rows |

**Constants and assumptions** sit in one place (`lib/assumptions.ts`), each with a label:

| Name | Value | Label in the UI |
| --- | --- | --- |
| Preliminary baseline | 760 kg/day (300 / 240 / 160 / 60) | "Preliminary baseline from capstone discussion, subject to validation" |
| Landfill emissions factor | 1.2 tCO2e per tonne | "Illustrative, unvalidated assumption. Replace with a cited factor." |
| Avoidable cost per kg | unset | "Not set. Enter an assumption." |

Prevention and diversion are kept apart so the same kilogram is never counted twice.

---

## 7. Client-side storage (`lib/storage.ts`, `lib/store.tsx`)

- **Key:** `gp.records.v1`. Saving writes the whole `StoredState`.
- **First visit:** nothing stored → load `data/demo.json` and save it.
- **Hydration:** the server renders a loading skeleton. Records are read only after the page has mounted in the browser, so the server and browser HTML match.
- **Bad or old data:** if JSON parsing or Zod validation fails, the app keeps a copy under `gp.records.backup`. It then loads the demo data and shows a notice: "Saved data could not be read and was replaced with demo data."
- **Storage unavailable** (private mode, full): the app still works in memory and shows "Changes won't be saved on this device."
- **Reset to sample data:** a confirmation dialog, then the demo data replaces all records and the last insight is cleared.
- **Limits stated in the UI and README:** data stays on this device and this browser only. Clearing the browser deletes it. It is not a shared or secure database.

---

## 8. AI route (`app/api/insights/route.ts`)

### Request (validated with Zod, body ≤ 16 KB)

```ts
{ question: "top-category" | "vs-baseline" | "priorities" | null,
  metrics: AggregatedMetrics }   // produced by aggregateForAI()
```

Free-text questions are **not** accepted in v1. Using only the three preset questions keeps the input small and makes prompt injection much harder.

### Processing

1. If `AI_LIVE_ENABLED !== "true"` or there is no `OPENAI_API_KEY`, return **503** `{ code: "AI_UNAVAILABLE" }`. The page then offers the labelled rule-based example.
2. Size check, then Zod check, then **400** if either fails.
3. Rate limit, then **429** if over the limit (see D1).
4. Call OpenAI with `OPENAI_MODEL`, a fixed system prompt, the metrics as data, a timeout of about 20 s and capped output tokens. Request JSON output in the shape `{ findings[], recommendations[], limitations[] }`.
5. Validate that shape with Zod. If it doesn't match, return **502**.
6. Return **200** with the insight.

### System prompt rules (fixed on the server)

- Use only the figures provided. Do not invent numbers or claim verified savings.
- Never recommend cutting nutritionally required food portions.
- Every recommendation is subject to food safety, security and officer review.
- State the limitations: demo data, preliminary baseline, illustrative emissions factor.

### Status codes and errors (book 4.5)

| Code | When | User sees |
| --- | --- | --- |
| 200 | Insight returned | The insight, labelled "Live AI · demo data" |
| 400 | Bad or oversized request | "The request could not be processed." |
| 405 | Not a POST | — |
| 429 | Rate limit hit | "Too many requests. Please try again later." |
| 502 | AI reply unusable | "The AI service returned an unexpected answer. (ref XXXX)" |
| 503 | Live AI off or no key | "Live AI is not enabled here. Show a labelled example instead?" |
| 500 | Our bug | "Something went wrong. (ref XXXX)" |

Every error logs the full detail with the same reference code to the Vercel logs. Nothing is swallowed silently. The AI's text is shown as plain text and never run or rendered as HTML.

---

## 9. Pages and UI

Visual style comes from the mockup: navy sidebar, emerald and gold accents, white cards, coloured KPI tiles. It also follows brief section 7: light theme, readable type, keyboard access, good contrast, little animation.

| Page | Contents |
| --- | --- |
| **Every page** | Sidebar with 4 links; header "Penjara Kajang · Pilot"; permanent banner **"MVP · Simulated / demonstration data · Not actual Kajang results"** |
| **Dashboard** | Date range filter (last 7 / 14 / 28 days / all / custom). 5 KPI cards, each with a "how calculated" tooltip and a state: value, **N/A**, **No data** or **Estimate**. Daily food-waste line vs the 760 kg baseline line. Category breakdown (stacked bars plus totals). Prevention vs baseline shown separately. Latest-insight panel: current, **stale**, or "Generate insights". |
| **Data Entry** | Form (section 5 rules, messages beside each field). Table of records with edit and delete (confirmation). "Reset to sample data" (confirmation). Demo rows marked with a "Demo" tag. |
| **AI Advisor** | "Generate insights" button and the 3 preset questions. States: idle, loading, result, error, unavailable, stale. Source badge: **Live AI** or **Example (rule-based, not AI)**. |
| **Impact Simulator** | Inputs: target %, baseline kg/day, operating days, avoidable cost per kg, emissions factor. Results update instantly. An "Assumptions" box is kept separate from results. A note says: "Scenario only. Not recorded performance. Diversion and composting don't automatically reduce food purchasing costs." |

Mockup items the brief places out of scope are left out: institution comparison, extra menu items and the export button.

---

## 10. Security checklist (book 4.4, applied)

| Threat | This app |
| --- | --- |
| Secret exposure | `OPENAI_API_KEY` only in Vercel env vars; never `NEXT_PUBLIC_`; `.env*` in `.gitignore`; a build check searches the client bundle for the key name |
| Open endpoint | `/api/insights` is treated as public: switch, size limit, Zod, rate limit, capped output |
| Unvalidated input | Zod on the server; 16 KB body limit; preset questions only |
| AI cost runaway | Live AI off by default; max output tokens; OpenAI account spending limit (set by the owner) |
| Prompt injection / unsafe output | No free text in; output shape validated; shown as plain text only |
| Information leakage | Generic messages + ref codes; stack traces only in logs |
| Sensitive data | Synthetic, aggregate data only; no personal fields exist in the model |
| CSRF | Not applicable: no sign-in or cookies, and the only route is a read-only POST |
| SQL injection | Not applicable: no database |

---

## 11. Decisions

Decisions recorded 3 Dec 2026, from the project owner's approval of the recommendations.

| ID | Decision | Status | Effect |
| --- | --- | --- | --- |
| D1 | Rate limiting for live AI | **Decided: option A** | Live AI stays off on the public site. Switch it on only for a supervised demo, with an OpenAI spending cap set first |
| D2 | OpenAI model | **Deferred** until a live demo is planned | Live AI cannot be switched on until a model is chosen. Tickets 13 and 14 test with live AI off |
| D3 | Independent code review | **Decided:** ChatGPT Codex if available, otherwise a fresh review session labelled as a weaker check | Ticket 11 |
| D4 | GitHub repository | **Decided:** the owner's existing **public** repo `eastmutiara-glitch/GREEN-PRISON-TRANSFORMATION-FRAMEWORK` (replaces the earlier private-repo plan) | Ticket 12 pushes the code there. Anyone can read it, so it must never hold secrets or prison data |

**D1. Rate limiting for live AI.** The brief requires effective server-side rate limits. The book (4.4) says counts must sit in shared storage, because Vercel runs many short-lived copies that share no memory. The built route has a per-instance limiter (5 requests per minute). That only slows down one runaway client and is **not** an effective public limit. Options:
- **A (chosen):** live AI **off** on the public deployment (`AI_LIVE_ENABLED=false`). Switch it on only for a supervised demo, with an OpenAI spending cap. The brief explicitly allows this.
- **B:** add a free-tier Redis store (for example Upstash) only for rate-limit counters. This adds one outside service and one more secret.
- **C:** a Vercel firewall rate-limit rule, if your Vercel plan includes it. Check this before relying on it.

**D2. OpenAI model.** The model is read from `OPENAI_MODEL`. No model is fixed in the code. Choose one before live AI is switched on. I'll check the current OpenAI model list and recommend one when you're ready. Until then, tickets 13 and 14 test the AI Advisor with live AI off, using the labelled rule-based example.

**D3. Independent code review (book 4.7).** The book wants a model from a different company, such as ChatGPT Codex, to review the diff. If you don't have one, a fresh review session is the fallback. It is a weaker check, and its report will say so.

**D4. Repository.** On 3 Dec 2026 the owner chose the existing public repository `eastmutiara-glitch/GREEN-PRISON-TRANSFORMATION-FRAMEWORK` instead of a new private one. Because it is public, it may contain only code, synthetic demo data and documents. No API keys, `.env` files, inmate data or confidential records may ever go in it.

---

## 12. Testing and definition of done

- **Unit tests (Vitest):** every calculation, including the acceptance check that 30% of 760 kg/day gives 228 prevented and 532 remaining. Also N/A cases, negative net savings, and all validation rules.
- **Route tests:** 503 when off, 400 for bad input, 200 shape with a mocked OpenAI client, and safe 500.
- **Storage tests:** corrupt JSON, wrong version, unavailable storage.
- **Browser smoke test** (`npm run smoke`): 24 checks across the four pages, including add, edit, delete, reset, persistence, the simulator acceptance check, AI-off state, stale insight, 404 page and phone layout. Current result: 24/24 on the production build (local).
- **Bundle check** (`npm run check:bundle`): fails if a secret reaches the browser.
- **Checks on every ticket:** `tsc --noEmit` (strict), tests, `next build`. Current result: 36/36 unit tests and a passing build.
- **User test (book 4.12, UAT):** one Food Management Officer uses the Vercel preview, unaided, to do three tasks: (1) record a day's food waste and recovery, (2) read the five KPIs and say what they show, (3) run a 30% prevention scenario. We note where they hesitate or get stuck. Every finding is fixed or answered before the MVP is called done. Only demo data is used, with no real prison records.
- **Definition of done** (book 4.3):
  - **For each ticket:** it works in the browser (screenshot), tests cover main and failure paths, inputs are validated, errors are helpful, there are no secrets, it is reviewed, and it has a clear commit.
  - **For the MVP:** all of the above, plus the smoke test passes on the Vercel preview, and the user test (ticket 14) is done with its findings fixed or answered.

## 13. Deployment

GitHub repo → Vercel project → **preview deploy per branch** → smoke test (book 4.12) → production, **only with your approval**.

Environment variables:

| Name | Where | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` | Vercel (server) | none |
| `OPENAI_MODEL` | Vercel (server) | see D2 |
| `AI_LIVE_ENABLED` | Vercel (server) | `false` |

## 14. Tickets

### Build tickets (done)

| # | Ticket | Status |
| --- | --- | --- |
| 1 | Setup: Next.js, Tailwind, UI components, Vitest, AGENTS.md, .env.example | Done |
| 2 | Types, Zod validation, 28-day demo data | Done |
| 3 | Calculations + tests (incl. 30% of 760 = 228 / 532) | Done |
| 4 | Browser storage with safe recovery | Done |
| 5 | Layout, navigation, demo banner, error pages | Done |
| 6 | Dashboard | Done |
| 7 | Data Entry | Done |
| 8 | Impact Simulator | Done |
| 9 | AI Advisor + protected route | Done |
| 10 | README, smoke test, bundle check | Done |

### Release tickets (next, in order)

| # | Ticket | Acceptance criteria | Needs |
| --- | --- | --- | --- |
| 11 | Independent code review | The reviewer gets the diff, brief.md and ARCHITECTURE.md. Every finding is fixed or answered in writing, then reviewed again until clean | D3 |
| 12 | GitHub repository | Full history pushed to the owner's public repo, no secrets or prison data in the repo, `.env.example` present | D4 |
| 13 | Vercel preview deploy + smoke test | Repo imported to Vercel with `AI_LIVE_ENABLED=false`, preview URL opens on a laptop and a phone, `npm run smoke` passes 24/24 against the preview, a deliberate error appears in Vercel logs | Ticket 12 |
| 14 | User test with a Food Management Officer | The three tasks in section 12 are done on the preview, and the findings are written down | Ticket 13 |
| 14a | Fixes from the user test | Each finding is fixed, or the decision not to fix it is recorded. The smoke test passes again | Ticket 14 |

Production deployment comes after ticket 14a, and **only with your approval**. Live AI stays off until D1 and D2 are settled.

The app should work after every ticket.

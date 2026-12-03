# ARCHITECTURE.md — GREENPRISON AI (MVP v1)

**Status:** Draft for review. No feature code has been written.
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
README.md                 install, configure, demo reset, deploy
.env.example              placeholders only
app/
  layout.tsx              sidebar navigation, demo banner, footer disclaimer
  page.tsx                Dashboard
  data-entry/page.tsx
  ai-advisor/page.tsx
  simulator/page.tsx
  api/insights/route.ts   the only server route
  not-found.tsx, error.tsx  friendly error pages
components/
  ui/                     shadcn/ui components
  layout/                 Sidebar, DemoBanner, PageHeader
  dashboard/              KpiCard, KpiCards, WasteTrendChart, CategoryChart, InsightPanel, DateRangeFilter
  data-entry/             RecordForm, RecordTable, DeleteDialog, ResetDialog
  advisor/                PresetQuestions, InsightView, InsightStates
  simulator/              ScenarioInputs, ScenarioResults, AssumptionsNote
lib/
  types.ts                shared types
  validation.ts           Zod schemas (used in the browser AND on the server)
  calculations.ts         KPIs, baseline comparison, simulator, aggregation for AI
  storage.ts              localStorage read and write, recovery
  store.tsx               React context + hooks (useRecords, useInsight)
  fingerprint.ts          stable hash of the data an insight was made from
  ruleBasedInsights.ts    labelled offline example
  format.ts               rounding for display only (kg, t, RM, %, tCO2e)
data/
  demo.json               28 synthetic days, marked demo
tests/
  calculations.test.ts
  validation.test.ts
  storage.test.ts
  insightsRoute.test.ts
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

## 11. Open decisions (need your answer)

**D1. Rate limiting for live AI.** The brief requires effective server-side rate limits. The book (4.4) says counts must sit in shared storage, because Vercel runs many short-lived copies that share no memory. Options:
- **A (recommended):** live AI **off** on the public deployment (`AI_LIVE_ENABLED=false`). Switch it on only for a supervised demo, with an OpenAI spending cap. The brief explicitly allows this.
- **B:** add a free-tier Redis store (for example Upstash) only for rate-limit counters. It adds one outside service and one more secret.
- **C:** a Vercel firewall rate-limit rule, if your Vercel plan includes it. This needs checking before we rely on it.

**D2. OpenAI model.** The model is set with `OPENAI_MODEL`. I'll confirm which current model to use when we reach ticket 9, rather than fix one now.

**D3. Code review by a different model (book 4.7).** Do you have ChatGPT Codex or another non-Claude reviewer? If not, I'll use a fresh review session and label it as a weaker check.

**D4. Repository.** GitHub is linked as `eastmutiara-glitch`. I'll test access and **ask before** creating the repository or pushing.

---

## 12. Testing and definition of done

- **Unit tests (Vitest):** every calculation, including the acceptance check that 30% of 760 kg/day gives 228 prevented and 532 remaining. Also N/A cases, negative net savings, and all validation rules.
- **Route tests:** 503 when off, 400 for bad input, 200 shape with a mocked OpenAI client, and safe 500.
- **Storage tests:** corrupt JSON, wrong version, unavailable storage.
- **Checks on every ticket:** `tsc --noEmit` (strict), tests, `next build`.
- **Definition of done** (book 4.3): works in the browser (screenshot), tests cover main and failure paths, inputs validated, helpful errors, no secrets, reviewed, clear commit.

## 13. Deployment

GitHub repo → Vercel project → **preview deploy per branch** → smoke test (book 4.12) → production, **only with your approval**.

Environment variables:

| Name | Where | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` | Vercel (server) | none |
| `OPENAI_MODEL` | Vercel (server) | see D2 |
| `AI_LIVE_ENABLED` | Vercel (server) | `false` |

## 14. Build order (tickets, from PLAN.md)

1 Setup · 2 Types, validation, demo data · 3 Calculations + tests · 4 Storage · 5 Layout and banner · 6 Dashboard · 7 Data Entry · 8 Simulator · 9 AI Advisor + route · 10 Hardening, smoke test, README.

The app should work after every ticket.

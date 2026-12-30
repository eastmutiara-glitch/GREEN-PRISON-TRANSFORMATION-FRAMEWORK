# ARCHITECTURE.md — GREENPRISON AI (MVP v1, with v1.1 planned)

**Status:** v1 (browser storage) is built, reviewed (ticket 11) and pushed to GitHub (ticket 12). It has not been deployed. **v1.1 is planned:** a Neon Postgres database and staff sign-in with roles (section 15, tickets 14 to 18). No v1.1 code has been written yet.
**Last updated:** 3 Dec 2026. Owner chose Neon for the database. Sections 1 to 10 describe v1 as built; section 15 describes what changes in v1.1.
**Inputs:** `brief.md` (what we build), *Build With Me* chapters 2.2, 4.3, 4.4, 4.5 and 4.6 (how we build it), and the dashboard mockup (visual style only).
**Rule for this document:** it places every item in the brief. It adds nothing the brief does not ask for. Gaps are listed in section 11.
**Scope change (3 Dec 2026):** the owner chose Neon as the database. Brief section 2 lists "external databases", "user accounts, authentication and access roles" and "shared records across devices" as out of scope for v1. They are now **in scope for v1.1**. `brief.md` should be updated to match (decision D9).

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
│   4. Call AI Gateway with fixed system prompt + metrics, capped output  │
│   5. Validate the reply's shape              bad → 502                  │
│   6. Safe error: user sees message + ref; detail goes to Vercel logs    │
│  AI access: Vercel OIDC token, sent with each request (no stored key)   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                ▼
                         Vercel AI Gateway (outside service)
```

There is one server route. Everything else runs in the browser. There is no database, no sign-in and no user accounts. All of these are out of scope in the brief.

---

## 2. Brief → architecture map

| Brief says | Architecture answer | Runs where |
| --- | --- | --- |
| US01 to US03: record waste, recovery and training | `/data-entry` form, one record per date, add, edit and delete | Browser |
| Records persist; reset to sample data | `lib/storage.ts`, localStorage with versioned key, seed from `data/demo.json` | Browser |
| US04: five KPIs | `KpiCards` reading `lib/calculations.ts` | Browser |
| US05: trends and category breakdown | `WasteTrendChart` (daily vs 1,053 kg baseline), `CategoryChart` | Browser |
| Recalculate on record or date change | Every view derives from `records` + `dateRange`; nothing is cached | Browser |
| US06: AI insights | `/ai-advisor` → `POST /api/insights` → Vercel AI Gateway | **Server** |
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
  insights-server.ts      server-only AI pipeline (checks, AI Gateway call, safe errors)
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
| `emissionsAvoidedT(rs, factor)` | composted kg ÷ 1000 × factor (dashboard: 0.66 net); other recovery not counted | labelled "Estimate, IPCC Tier 1 defaults (Malaysia BTR1)" |
| `inmatesTrained(rs)` | Σ newlyTrainedInmates | all null → "No data" |
| `averageDailyWasteKg(rs)` | Σ total ÷ number of recorded days | 0 days → N/A |
| `preventionVsBaselineKg(rs)` | 1,053 − average daily waste | shown separately from diversion, never added to it |
| `simulate(inputs)` | the 5 simulator formulas in brief section 4 | avoidable cost unset → savings show "Enter an assumption" |
| `estimateWasteFromInmates(inmates, g)` | inmates × grams per inmate per day ÷ 1,000; category split by baseline shares | missing or invalid input → message, not zero |
| `aggregateForAI(rs)` | totals, category shares, weekly averages, KPI values | sends no raw daily rows |

**Constants and assumptions** sit in one place (`lib/assumptions.ts`), each with a label:

| Name | Value | Label in the UI |
| --- | --- | --- |
| Preliminary baseline | 1,053 kg/day: 126.7 g x 8,312 inmates (28 Dec 2026). Rate from 18 Sept 2026, 760 kg for 6,000 inmates (weighed: rice 149, vegetables 52; assumed: vegetable preparation 300, chicken 78, fish 60, fruit 121) | "Preliminary estimate. Only 33.5 g of the 126.7 g rate was weighed" |
| Food waste per inmate | 126.7 g a day (760 kg ÷ 6,000 inmates), editable; 33.5 g of it weighed | "Preliminary estimate 126.7 g" |
| Landfill emissions factor (simulator default, prevented waste) | 0.84 tCO2e per tonne; range 0.56 to 1.40 by landfill type | "Default 0.84: IPCC Tier 1 defaults (Malaysia BTR1)" |
| Net factor for composted waste (dashboard KPI 4, AI metrics; other recovery not counted) | 0.66 tCO2e per tonne (landfill 0.84 minus composting) | "Estimate, IPCC Tier 1 defaults (Malaysia BTR1)" |
| Avoidable cost per kg | unset | "Not set. Enter an assumption." |

Prevention and diversion are kept apart so the same kilogram is never counted twice.

**Emissions factors (owner-approved 5 Dec 2026).** The earlier 1.2 tCO2e/t was unsourced. The factors now come from Malaysia's first Biennial Transparency Report (BTR1) to the UNFCCC, IPCC Tier 1 defaults, methane GWP 28. The landfill site type is not known, so the figures stay labelled as estimates. Composting uses IPCC Tier 1 defaults (4 g CH4 and 0.24 g N2O per kg; N2O GWP 265), about 0.18 tCO2e/t, so 0.84 − 0.18 ≈ 0.66. Only composted waste is counted: other verified recovery (such as fish waste sent to a collector, SOP-03) has unknown process and transport emissions, so no emissions figure is claimed for it. A changed factor also changes the insight fingerprint, so insights made with the old factor show as out of date.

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

1. If `AI_LIVE_ENABLED !== "true"` or there is no Vercel OIDC token, return **503** `{ code: "AI_UNAVAILABLE" }`. The page then offers the labelled rule-based example.
2. Size check, then Zod check, then **400** if either fails. Since ticket 17 the request carries only the preset question: the server reads the shared records and calculates the metrics itself, so a caller cannot send made-up figures.
3. Rate limit, then **429** if over the limit (see D1). Since ticket 17 this is counted in Postgres: 10 requests per person per hour and 100 for all staff together per day. Each request is written before it is counted, and refused requests count too.
4. Call Vercel AI Gateway (OpenAI Responses API) with `AI_MODEL` or the default `openai/gpt-6-luna`, a fixed system prompt, the metrics as data, a timeout of about 20 s and capped output tokens. Request JSON output in the shape `{ findings[], recommendations[], limitations[] }`.
5. Validate that shape with Zod. If it doesn't match, return **502**.
6. Since ticket 17: save the answer in `insights` as the latest shared insight and return it.
6. Return **200** with the insight.

### System prompt rules (fixed on the server)

- Use only the figures provided. Do not invent numbers or claim verified savings.
- Never recommend cutting nutritionally required food portions.
- Every recommendation is subject to food safety, security and officer review.
- State the limitations: demo data, preliminary baseline, emissions factor is an estimate (landfill type unknown).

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
| **Every page** | Sidebar with Jabatan Penjara Malaysia crest, centred title "GREEN PRISON DASHBOARD" (BM: "DASHBOARD PENJARA HIJAU"), EN / BM language switch (ticket 20) and links by role; header "Jabatan Penjara Malaysia · Pilot MVP"; permanent banner **"MVP · Simulated / demonstration data · Not actual Kajang results"** |
| **Dashboard** | Date range filter (last 7 / 14 / 28 days / all / custom). 5 KPI cards, each with a "how calculated" tooltip and a state: value, **N/A**, **No data** or **Estimate**. Daily food-waste line vs the 1,053 kg baseline line. Category breakdown (stacked bars plus totals). Prevention vs baseline shown separately. Latest-insight panel: current, **stale**, or "Generate insights". |
| **Data Entry** | Form (section 5 rules, messages beside each field). Table of records with edit and delete (confirmation). "Reset to sample data" (confirmation). Demo rows marked with a "Demo" tag. |
| **AI Advisor** | "Generate insights" button and the 3 preset questions. States: idle, loading, result, error, unavailable, stale. Source badge: **Live AI** or **Example (rule-based, not AI)**. |
| **Impact Simulator** | Top card: number of inmates and grams per inmate give potential waste per day, month and year, by category, and can set the scenario baseline. Scenario inputs: target %, baseline kg/day, operating days, avoidable cost per kg, emissions factor. Results update instantly. An "Assumptions" box is kept separate from results. A note says: "Scenario only. Not recorded performance. Diversion and composting don't automatically reduce food purchasing costs." |

Mockup items the brief places out of scope are left out: institution comparison, extra menu items and the export button.

---

## 10. Security checklist (book 4.4, applied)

| Threat | This app |
| --- | --- |
| Secret exposure | No stored AI key: a short-lived Vercel OIDC token is read on the server; never `NEXT_PUBLIC_`; `.env*` in `.gitignore`; a build check searches the client bundle for the key name |
| Open endpoint | `/api/insights` is treated as public: switch, size limit, Zod, rate limit, capped output |
| Unvalidated input | Zod on the server; 16 KB body limit; preset questions only |
| AI cost runaway | Live AI off by default; max output tokens; AI Gateway budget, auto-reload off (set by the owner) |
| Prompt injection / unsafe output | No free text in; output shape validated; shown as plain text only |
| Information leakage | Generic messages + ref codes; stack traces only in logs |
| Sensitive data | Synthetic, aggregate data only; no personal fields exist in the model |
| CSRF | Session cookies are HTTP-only and `SameSite=Lax` or stricter (Neon Auth SDK); server actions check the request origin (Next.js); the only cookie-authenticated route is a JSON POST |
| SQL injection | Not applicable: no database |

---

## 11. Decisions

Decisions recorded 3 Dec 2026, from the project owner's approval of the recommendations.

| ID | Decision | Status | Effect |
| --- | --- | --- | --- |
| D1 | Rate limiting for live AI | **Decided: option A** | Live AI stays off on the public site. Switch it on only for a supervised demo, with an AI Gateway budget set first |
| D2 | AI provider and model | **Decided 31 Dec 2026:** Vercel AI Gateway, `openai/gpt-6-luna` | Test on a preview before switching on live AI |
| D3 | Independent code review | **Decided:** ChatGPT Codex if available, otherwise a fresh review session labelled as a weaker check | Ticket 11 |
| D4 | GitHub repository | **Decided:** the owner's existing **public** repo `eastmutiara-glitch/GREEN-PRISON-TRANSFORMATION-FRAMEWORK` (replaces the earlier private-repo plan) | Ticket 12 pushes the code there. Anyone can read it, so it must never hold secrets or prison data |
| D5 | Database | **Decided:** Neon Postgres, Singapore region. Created directly in Neon, not through the Vercel integration (see D5 update) | Tickets 14 to 18 |
| D6 | Sign-in provider | **Decided (4 Dec 2026): Neon Auth** (managed Better Auth), as recommended. App roles in a `user_roles` table (see D6 update) | Ticket 15 |
| D7 | Sign-in method and accounts | **Decided (4 Dec 2026):** email and password, accounts created by an admin, no public sign-up, as recommended | Ticket 15 |
| D8 | Department data approval | **Open, owner action.** Approval needed before any real (non-demo) Kajang data is entered | Entering real data; production use |
| D9 | Update `brief.md` for v1.1 scope | **Decided (4 Dec 2026):** yes, a short v1.1 scope section | Ticket 14 |

**D1 update for v1.1.** Once the database exists, AI request counts can live in Postgres (book 4.4: "rate limiting lives in the database"). Ticket 17 adds a per-user limit there, which is an effective limit. Live AI still stays off until D2 is decided and a spending cap is set.

**D1. Rate limiting for live AI.** The brief requires effective server-side rate limits. The book (4.4) says counts must sit in shared storage, because Vercel runs many short-lived copies that share no memory. The built route has a per-instance limiter (5 requests per minute). That only slows down one runaway client and is **not** an effective public limit. Options:
- **A (chosen):** live AI **off** on the public deployment (`AI_LIVE_ENABLED=false`). Switch it on only for a supervised demo, with an AI Gateway budget. The brief explicitly allows this.
- **B:** add a free-tier Redis store (for example Upstash) only for rate-limit counters. This adds one outside service and one more secret.
- **C:** a Vercel firewall rate-limit rule, if your Vercel plan includes it. Check this before relying on it.

**D2. AI provider and model (decided 31 Dec 2026).** The owner chose Vercel AI Gateway. The default model is `openai/gpt-6-luna`, the cheapest one checked (US$0.10 in / US$0.50 out per million tokens, Dec 2026). `AI_MODEL` changes it. It has not been tested with a real request yet.

**D3. Independent code review (book 4.7).** The book wants a model from a different company, such as ChatGPT Codex, to review the diff. If you don't have one, a fresh review session is the fallback. It is a weaker check, and its report will say so.

**D5. Database.** Neon serverless Postgres. The original plan was to create it from Vercel's Neon integration; the owner created it directly in Neon instead and set `DATABASE_URL` in Vercel by hand (see D5 update below). Region: **AWS Asia Pacific (Singapore)**, the closest Neon region to Kajang. The Vercel functions region is set to Singapore (`sin1`) as well, to keep the app close to the database. Neon's free plan is enough for the pilot. Check its storage and compute limits at setup.

**D6. Sign-in provider.** *Recommended: Neon Auth*, Neon's managed version of the Better Auth library. Users and sessions are stored in the same Neon database (`neon_auth` schema), so they branch with the data, and *Build With Me* uses it too. Its Admin plugin is listed as supported, so admins can create users and set roles. Check before relying on it: it is offered only in AWS regions, so confirm it is available for a Singapore project, and some Better Auth plugins are not yet supported ([Neon Auth roadmap](https://neon.com/docs/auth/roadmap)). *Fallback: Auth.js* with a Drizzle adapter in the same database. It is more code to own, but it does not depend on Neon's auth service.

**D7. Sign-in method.** Recommended: email and password. An admin creates each account, and there is no public sign-up page. Passwords are hashed by the auth library (book 3.7), sign-in attempts are rate-limited, and sessions use secure, HTTP-only cookies that other sites cannot use. Google sign-in is left out, because staff may not use personal Google accounts for work.

**D6/D7 update (4 Dec 2026, ticket 15).** The owner approved the recommendations. Findings while building:
- Neon Auth is available in AWS Singapore and is enabled on the Neon `dev` and `main` branches, with public sign-up switched off on both. `main` was set up on 4 Dec 2026 with the owner's OK (localhost origins off, trusted domain `https://greenprison-ai.vercel.app`).
- Neon's Admin plugin supports only its own roles ("admin" and "user"); custom roles are on Neon's roadmap. So the app role (officer, director, admin) is stored in a `user_roles` table (migration `0001`). App admins also get Neon's "admin" role, which Neon requires for its account-management calls. A user with no `user_roles` row has no access, except that a user marked admin in the Neon Console counts as admin, so the first admin on a branch can be set up.
- Neon Auth's own rate limiting is not documented for the managed service, so sign-in attempts are counted in Postgres (`sign_in_attempts`, email stored only as a SHA-256 hash). Per 15 minutes: 5 failures for one email from one network address, 20 from one address, 50 for one email from anywhere. Each attempt is written before Neon Auth is asked, so parallel attempts count against each other.
- **Known limit:** the Neon Auth URL itself is public, so someone who finds it can try passwords against Neon directly, outside this app's limit. That path relies on Neon's own protections and on passwords of 12+ characters (enforced when an admin sets one). Before real use (D8), ask Neon what rate limits the managed service applies, and consider a Vercel firewall rule or a Department IP allowlist.
- The last enabled admin cannot be demoted or disabled. If the app ever has no admin, the owner can run `UPDATE user_roles SET role = 'admin' WHERE user_id = '<id>'` on that branch in the Neon SQL editor.
- The browser can reach only "get session" and "sign out" through `/api/auth`. Sign-in goes through a server action that applies the rate limit; sign-up, account deletion and admin calls from the browser are refused.
- Password reset by email (added 4 Dec 2026 at the owner's request): **Forgot your password?** on the sign-in page emails a one-hour link from Neon's shared sender (auth@mail.myneon.app) to `/reset-password`, where the user chooses a 12+ character password. Both steps are rate-limited like sign-in; the forgot page gives the same answer for any email. Neon recommends a custom email provider for real production use (open item). An admin can still set a new password on **Staff accounts**.
- Each branch has its own users, so dev accounts do not exist on `main`.
- Neon Auth accepts sign-ins only from trusted web addresses, set per branch. Each Vercel preview address must be added to `dev` before sign-in works there (a wildcard for all `vercel.app` previews was not added, because it would trust other people's Vercel sites too).

**D8. Department data approval.** The app stores **aggregated operational figures only**: kilograms, ringgit and headcounts of newly trained inmates. There are no inmate names, IDs, photos or case details, and the schema has no columns for them. Even so, putting real Kajang Prison figures in a cloud database outside the Department's own systems may need approval from the Malaysia Prison Department, and may fall under government data-handling rules. Until that approval is in writing, the database holds **demonstration data only**, and the "Demo data" banner stays on.

**D5 update (4 Dec 2026).** The owner created the Neon project `greenprison-ai` (AWS Singapore, Postgres 17, free plan) directly in Neon and set `DATABASE_URL` in Vercel by hand: Production uses the Neon `main` branch; Preview and Development share one Neon `dev` branch. The Vercel–Neon integration is not installed, so previews do **not** get a Neon branch each. Previews still never touch production data. `DATABASE_URL_UNPOOLED` is not set; migrations use `DATABASE_URL` unless it is added.

**D9. Brief.** `brief.md` listed the database and sign-in as out of scope. Decided 4 Dec 2026: a short "In scope — Version 1.1" section was added in ticket 14, so the brief, the architecture and the tickets agree.

**D4. Repository.** On 3 Dec 2026 the owner chose the existing public repository `eastmutiara-glitch/GREEN-PRISON-TRANSFORMATION-FRAMEWORK` instead of a new private one. Because it is public, it may contain only code, synthetic demo data and documents. No API keys, `.env` files, inmate data or confidential records may ever go in it.

---

## 12. Testing and definition of done

- **Unit tests (Vitest):** every calculation, including the acceptance check that 30% of 760 kg/day gives 228 prevented and 532 remaining. Also N/A cases, negative net savings, and all validation rules.
- **Route tests:** 503 when off, 400 for bad input, 200 shape with a mocked model call, and safe 500.
- **Storage tests:** corrupt JSON, wrong version, unavailable storage.
- **Browser smoke test** (`npm run smoke`): 24 checks across the four pages, including add, edit, delete, reset, persistence, the simulator acceptance check, AI-off state, stale insight, 404 page and phone layout. Current result: 24/24 on the production build (local).
- **Bundle check** (`npm run check:bundle`): fails if a secret reaches the browser.
- **Checks on every ticket:** `tsc --noEmit` (strict), tests, `next build`. Current result: 39/39 unit tests and a passing build (after ticket 11 fixes).
- **v1.1 tests:** each server action and route is tested signed out (refused), with the wrong role (refused), and with the right role (allowed). Migrations are built from the committed SQL files on a fresh test database, and the seed script loads the 28 demo days.
- **User test (book 4.12, UAT):** one Food Management Officer **signs in** to the Vercel preview and, unaided, does three tasks: (1) record a day's food waste and recovery, (2) read the five KPIs and say what they show, (3) run a 30% prevention scenario. We note where they hesitate or get stuck. Every finding is fixed or answered before the MVP is called done. Only demo data is used, with no real prison records.
- **Definition of done** (book 4.3):
  - **For each ticket:** it works in the browser (screenshot), tests cover main and failure paths, inputs are validated, errors are helpful, there are no secrets, it is reviewed, and it has a clear commit.
  - **For the MVP:** all of the above, plus the smoke test passes on the Vercel preview, and the user test (ticket 19) is done with its findings fixed or answered.

## 13. Deployment

GitHub repo → Vercel project → **preview deploy per branch** → smoke test (book 4.12) → production, **only with your approval**.

Environment variables:

| Name | Where | Default |
| --- | --- | --- |
| `AI_MODEL` | Vercel (server) | `openai/gpt-6-luna` |
| `AI_LIVE_ENABLED` | Vercel (server) | `false` |
| `DATABASE_URL` | Vercel (server), set by the owner: Production = Neon `main`, Preview/Development = Neon `dev` | pooled connection string, never in code or Git |
| `DATABASE_URL_UNPOOLED` | Optional, not set yet | direct (unpooled) connection string, preferred by `npm run db:migrate` when present |
| `NEON_AUTH_BASE_URL` | Vercel (server): Preview/Development = Neon `dev` Auth URL (set 4 Dec 2026); Production = Neon `main` Auth URL (set 4 Dec 2026) | none; without it the app stays closed |
| `NEON_AUTH_COOKIE_SECRET` | Vercel (server), sensitive: Preview set 4 Dec 2026; Production has its own value (set 4 Dec 2026) | none, 32+ characters |

All Vercel previews share the Neon `dev` branch; production uses `main`, so previews never touch production data (book 4.11). The Vercel–Neon integration, which would give each preview its own branch, is not installed (D5 update). Migrations are generated as SQL files (`drizzle-kit generate`), reviewed, and rehearsed on a branch. **Never use `drizzle-kit push`.** The owner applies migrations to production; the coding agent never holds the production connection string. Exception, 4 Dec 2026: with the owner's explicit OK, the coding agent applied `0000` and `0001` to `main` through the Neon MCP server (after a backup branch), without seeing the connection string.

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

### Release and v1.1 tickets (in order)

v1 goes online first in its browser-storage form, so the mockups and current screens can be shared quickly. The database and sign-in follow. The officer user test runs on v1.1, because that is the version they would really use.

| # | Ticket | Acceptance criteria | Needs | Status |
| --- | --- | --- | --- | --- |
| 11 | Independent code review | Reviewer gets the code and spec cold. Every finding is fixed or answered | D3 | Done (fresh-session review, a weaker same-vendor check) |
| 12 | GitHub repository | Full history pushed, no secrets or prison data, `.env.example` present | D4 | Done |
| 13 | Vercel preview of v1 + smoke test | Imported to Vercel with `AI_LIVE_ENABLED=false`. Opens on laptop and phone. Smoke test 24/24 on the preview. A deliberate error appears in Vercel logs. Mockups load at `/mockups/index.html` | Ticket 12; owner imports to Vercel | Done 3 Dec 2026 (https://greenprison-ai.vercel.app, public, smoke test 24/24; Vercel-log check still open) |
| 14 | Neon database set up | Neon project in Singapore, created directly in Neon (no Vercel integration, D5 update). `DATABASE_URL` set on Vercel only. Drizzle installed. Schema (section 15) as the first generated migration, reviewed. Seed script loads the 28 demo days, marked demo, into the `dev` branch only. Previews share the Neon `dev` branch. brief.md updated (D9) | D5, D9 | Done 4 Dec 2026 (PR #3; Neon `dev` migrated and seeded, production `main` not yet) |
| 15 | Staff sign-in with roles | Sign-in page, and no public sign-up. Admin creates accounts and sets roles (officer, director, admin). Every page and server action checks the session and the role on the server. Sign-in attempts are rate-limited. Signed-out users are sent to sign-in | D6, D7 | Done 4 Dec 2026 (PR #4); live on production with the owner's admin account; emailed password reset added |
| 16 | Records move to the database | Data Entry and the Dashboard read and write Postgres through server actions. Zod runs on the server. Officer or admin role is needed to write. One record per date is enforced by a unique constraint. Every change records who made it and when. "Reset to demo data" is admin-only and only affects demo rows. localStorage is no longer used for records | Tickets 14, 15 | Done 4 Dec 2026 (PR #7); live, with the 28 demo days loaded on production by the owner |
| 17 | Insights and AI limits in the database | The latest insight is stored in Postgres and shared by all staff, with stale detection kept. A per-user AI request count is kept in Postgres (closes D1's gap). Live AI still off until D2 | Ticket 16 | Done 4 Dec 2026 (PR #9, migration 0002 applied to production with the owner's OK). Migration 0002 adds `insights.lang` and an index on `ai_requests.created_at`; old request rows are pruned. The rule-based example is built on the server and saved for everyone; the AI route reads the records itself, counts requests in Postgres and saves its answer. Browser storage (`lib/storage.ts`) is removed |
| 18 | v1.1 hardening and review | Security checklist (4.4) re-run for sign-in, roles and database. Role tests for every route. Smoke test updated to sign in and passes on a preview. Independent review, with findings fixed | Ticket 17, D3 | In progress 4 Dec 2026. Security checklist re-run ([report](docs/reviews/ticket-18-security-checklist.md)): direct password guessing against Neon Auth stays open for the owner; Google sign-in, found switched on in Neon Auth, was removed on `main` and `dev` with the owner's OK. Role tests now cover every action, route and page gate (`tests/role-matrix.test.ts`). Security headers added. Smoke test signs in (admin test account on `dev`, never production); its run on a preview is still to do |
| 19 | User test with a Food Management Officer | The officer signs in and does the three tasks in section 12 on the v1.1 preview. Findings are written down | Ticket 18 | Not started |
| 19a | Fixes from the user test | Each finding is fixed, or the decision not to is recorded. Smoke test passes again | Ticket 19 | Not started |

Production deployment comes after ticket 19a, and **only with your approval**. Real Kajang data waits for D8. Live AI stays off until D2 is decided.

The app should work after every ticket.

---

## 15. v1.1: Neon database and staff sign-in

### 15.1 What changes

```
BROWSER (untrusted)                SERVER (Vercel, Singapore)                    NEON (Singapore)
pages, forms, charts  ── request ─►  session check (Neon Auth)  ─────────────►   neon_auth schema (users, sessions)
                                    role check (officer/director/admin)
                                    Zod validation
                                    Drizzle queries (values sent separately) ─►  app tables (below)
                                    calculations.ts (unchanged)
                                    AI route + DB rate limit ──► Vercel AI Gateway
```

- **Unchanged:** `lib/calculations.ts`, the KPI definitions, the simulator, the Zod rules, the page designs and the labelling rules.
- **Replaced:** `lib/storage.ts` and the browser store. Records come from the server instead. The browser keeps only small view preferences, such as the selected date range.
- **New:** `db/schema.ts`, `db/migrations/*.sql`, `db/seed.ts`, `lib/auth.ts`, server actions in `app/**/actions.ts`, and a sign-in page.

### 15.2 Roles (book 3.6)

There is one institution, Penjara Kajang, so there are no ownership checks across institutions. Access depends on role.

| Action | Officer | Director | Admin |
| --- | --- | --- | --- |
| View dashboard, simulator | Yes | Yes | Yes |
| Add, edit, delete daily records | Yes | No | Yes |
| Generate AI insights | Yes | Yes | Yes |
| Reset demo data | No | No | Yes |
| Create users, set roles | No | No | Yes |

Every check runs on the server, in each server action and route, never only in the page (book 2.2).

### 15.3 Schema (draft, Drizzle, for review in ticket 14)

| Table | Columns | Rules |
| --- | --- | --- |
| `daily_records` | `id`, `record_date` (date, **unique**), `vegetable_prep_kg`, `fish_prep_kg`, `rice_kg`, `leftover_veg_kg`, `composted_kg`, `other_food_recovery_kg` (numeric(10,1), ≥ 0), `recyclables_kg` (nullable), `avoided_expenditure_sen`, `intervention_cost_sen` (integer sen, nullable), `newly_trained_inmates` (integer, nullable), `is_demo` (boolean), `created_by`, `updated_by` (user id), `created_at`, `updated_at` | Check constraints: values ≥ 0; recovery ≤ total food waste. Money is stored as whole sen, never as a floating-point number (book 1.4, 3.2) |
| `insights` | `id`, `source` (live-ai / rule-based-example), `question`, `findings`, `recommendations`, `limitations` (JSON text arrays), `data_fingerprint`, `period_from`, `period_to`, `lang` (en / ms, nullable, added in migration 0002 for ticket 17), `created_by`, `created_at` | Latest row is shown to every staff member. AI text is stored and shown as plain text |
| `ai_requests` | `user_id`, `created_at` | Counted per user per hour (10) and for everyone per day (100) for the live AI limit (ticket 17) |
| `user_roles` (only if Neon Auth's admin roles are not enough) | `user_id`, `role` (officer / director / admin) | One role per user. Not in the first migration: decided in ticket 15 with D6 |

There are no inmate tables, no name columns and no ID-number columns. Training is one aggregate number per day.

### 15.4 Data rules

- **Aggregated data only.** Kilograms, ringgit and headcounts. Never inmate names, IDs, photos or case details (D8).
- **Demo data stays marked.** Seeded rows have `is_demo = true`, and the banner stays until real data is approved and entered.
- **Backups:** know Neon's restore window for the chosen plan before entering anything real (book 3.8). Branch before every migration (book 4.11).
- **Secrets:** `DATABASE_URL` and auth secrets live only in Vercel and local `.env.local`. They are never in Git, the browser, or the coding agent's reach for production (book 3.8, 4.11).

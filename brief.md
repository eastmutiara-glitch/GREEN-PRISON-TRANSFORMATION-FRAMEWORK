# GREENPRISON AI — MVP

**Capstone:** Green Prison Transformation Framework: A Sustainable Correctional Operations Model  
**Project owner:** Fakhrul Amin bin Ahmad  
**Organisation:** Malaysia Prison Department  
**Pilot institution:** Kajang Prison  
**Version:** 1.0 — Minimum Viable Product  
**Tagline:** Turning Data into Decisions. Turning Waste into Value.

## 1. Purpose

### Who is it for?

- **Prison Food Management Officer:** Records food waste, resource recovery and sustainability activities.
- **Prison Director:** Reviews performance and identifies opportunities for operational improvement.

### What hurts today?

The capstone identifies a need for a more integrated approach to food waste prevention, resource recovery and sustainability monitoring. Officers need a simple way to record waste and management needs measurable evidence to evaluate financial, environmental and social outcomes.

### Proposed solution

Build a lightweight AI-powered web dashboard that allows officers to record sustainability data and management to visualise performance, simulate improvements and receive actionable AI recommendations.

The MVP demonstrates feasibility rather than production readiness. Its purpose is to support better decisions, not replace professional judgement.

## 2. Scope

### In scope — Version 1

- One institution: Kajang Prison.
- Four pages: Dashboard, Data Entry, AI Advisor and Impact Simulator.
- Five sustainability KPIs.
- Food waste trends and category breakdowns.
- Manual entry, editing and deletion of demonstration records.
- Sample dataset and browser-based persistence.
- Live AI-generated insights and recommendations, when configured.
- Waste reduction scenarios with financial and environmental estimates.
- Responsive English-language interface.
- GitHub source repository and Vercel deployment.

### Deliberately out of scope

- Multiple institutions, user accounts, authentication and access roles.
- External databases, shared records across devices and enterprise integrations.
- IoT sensors, automated weighing and real-time monitoring.
- Custom AI model training and predictive machine learning.
- Complex approval workflows and automated disciplinary or operational decisions.
- Solar energy, water management, rainwater harvesting and biogas modules.
- Production deployment using confidential or identifiable prison data.

### In scope — Version 1.1 (added 4 Dec 2026, decision D9)

Version 1.1 moves records to a shared database and adds staff sign-in. It overrides the matching "out of scope" items above; everything else in this brief still applies. Details are in `ARCHITECTURE.md` section 15.

- A Neon Postgres database (Singapore region) for daily records, the latest insight and AI request counts, shared across devices.
- Staff sign-in with three roles (officer, director, admin). Accounts are created by an admin; there is no public sign-up.
- Aggregated daily figures only. No inmate names, IDs or personal data in any table. Until the Malaysia Prison Department approves real data in writing (D8), the database holds demonstration data only, marked as demo.
- Secrets (`DATABASE_URL`, auth secrets) live only in Vercel environment variables, never in Git or the browser.

## 3. Functionality

### User stories

| ID | As a... | I want to... | So that... |
| --- | --- | --- | --- |
| US01 | Food Management Officer | Record and update daily food waste | I can monitor waste generation. |
| US02 | Food Management Officer | Record composting and recycling quantities | I can measure resource recovery. |
| US03 | Food Management Officer | Record aggregate green-skills training participation | I can monitor training outputs. |
| US04 | Prison Director | View five sustainability KPIs | I can understand overall performance. |
| US05 | Prison Director | View waste trends and category breakdowns | I can identify improvement opportunities. |
| US06 | Prison Director | Generate AI insights from recorded data | I can prioritise suitable interventions. |
| US07 | Prison Director | Simulate waste reduction targets | I can estimate potential savings and environmental benefits. |

These personas describe responsibilities, not separate authenticated accounts.

### Page 1 — Performance Dashboard

- Show Kajang Prison, selected date range and a visible MVP/demo label.
- Display five KPI cards: waste diverted, resource recovery rate, net cost savings, estimated emissions avoided and inmates trained.
- Show daily food waste trend against the preliminary baseline and a category breakdown chart.
- Display the latest AI insight, if generated for the current dataset; otherwise invite the user to generate one.
- Recalculate all indicators when records or date filters change.
- Clearly distinguish missing data, zero values and illustrative estimates.

### Page 2 — Data Entry

Provide a simple dated record form containing:

- Food waste from vegetable preparation, fish preparation, rice and leftover vegetables (kg).
- Food waste composted (kg), other verified food waste recovery (kg), and non-food recyclables recovered (kg, reported separately).
- Documented avoided expenditure and incremental intervention costs (RM, optional).
- Number of newly trained inmates, counted once within the pilot (aggregate only).

Allow users to add, edit and delete records, with confirmation before deletion. Use one record per date. Calculate total food waste from the four categories. Reject negative or non-finite quantities, duplicate dates and food recovery exceeding generated food waste. Use whole numbers for training counts. Save valid records to localStorage and provide a confirmed reset to sample data.

### Page 3 — AI Sustainability Advisor

Provide a Generate Insights button and optional predefined questions:

- Which category contributes the most food waste?
- How has waste changed compared with the baseline?
- What should management prioritise next?

Use a server-side AI endpoint to interpret calculated metrics and aggregated demonstration data. Return key findings, practical recommendations and limitations. Do not invent figures, claim verified savings or recommend reducing nutritionally required food portions. Recommendations must remain subject to food safety, security and officer review.

Display loading, error and unavailable states. If no API key is configured, provide a clearly labelled rule-based example or unavailable message; never represent simulated output as live AI. Mark previous insights stale when underlying data changes.

### Page 4 — Impact Simulator

Allow the user to adjust a waste prevention target (0–100%), baseline daily waste, number of operating days, assumed avoidable cost per kg and assumed landfill emissions factor.

Show remaining daily waste, projected waste prevented, potential gross cost savings and estimated landfill emissions avoided (default 0.84 tCO2e/t). Update results immediately without calling AI. Label assumptions and scenario results separately from recorded performance. Do not imply that diversion or composting automatically saves food purchasing costs.

## 4. KPI and Calculation Logic

Calculate metrics in reusable TypeScript functions, not with the language model. Apply the selected date range consistently.

| KPI | Definition |
| --- | --- |
| Waste diverted (kg) | Sum of recorded food waste composted and other verified food waste recovery. |
| Resource recovery rate (%) | Food waste diverted / total generated food waste × 100. Show N/A if denominator is zero. |
| Net cost savings (RM) | Documented avoided expenditure minus incremental intervention costs. Show N/A when required financial inputs are incomplete. Negative results represent net costs. |
| Estimated emissions avoided (tCO2e) | Food waste diverted in tonnes × assumed landfill emissions factor, under the stated counterfactual. Updated 5 Dec 2026: composted tonnes only × 0.66 tCO2e/t net (landfill 0.84 minus composting; other recovery such as fish is not counted), IPCC Tier 1 defaults from Malaysia's BTR1. An estimate, not verified emissions avoided. |
| Inmates trained | Sum of newly trained inmates, with the officer responsible for avoiding duplicate counts. |

Food waste prevention is tracked separately from diversion: baseline daily waste minus observed average daily waste. Compare equivalent operating conditions where possible; the preliminary baseline is not a validated causal counterfactual.

Simulator formulas:

- Daily waste prevented = baseline daily waste × target percentage / 100.
- Remaining daily waste = baseline daily waste − daily waste prevented.
- Period waste prevented = daily waste prevented × operating days.
- Potential gross savings = period waste prevented × assumed avoidable cost per kg.
- Potential landfill emissions avoided = period waste prevented / 1,000 × assumed emissions factor.

Use RM, kg, tonnes and tCO2e consistently. Do not silently replace missing inputs with zero. Avoid double counting prevention and diversion. Keep full calculation precision internally and round only for display.

## 5. Initial Dataset

The baseline is **1,053 kg/day** (updated 30 Dec 2026): 126.7 g for each of the 8,312 inmates at Kajang on 28 Dec 2026. It is an estimate. The rate comes from the owner's figures for 18 Sept 2026 with 6,000 inmates, when only 201 kg was weighed:

| Food waste category | kg/day | Basis |
| --- | ---: | --- |
| Leftover rice | 149 | Weighed (94 lunch, 55 dinner) |
| Leftover vegetables | 52 | Weighed (25 lunch, 27 dinner) |
| Vegetable preparation | 300 | Assumed 15% of 2,000 kg |
| Chicken preparation | 78 | Assumed 13% of 600 kg |
| Fish preparation | 60 | Assumed 10% of 600 kg |
| Fruit | 121 | Assumed about 6.7% of 1,800 kg, set to match 126.7 g per inmate; not a sourced average |
| **Total** | **760** | 126.7 g per inmate, of which 33.5 g weighed |

Create a small, clearly labelled synthetic dataset covering 28 days to demonstrate charts, manual editing and KPI calculations. All intervention results, financial inputs, recovery quantities and training counts must be explicitly identified as demonstration data. Do not present synthetic records as actual prison performance.

Suggested simulator defaults: 1,053 kg/day, 30% prevention target, 365 days and 0.84 tCO2e/tonne as the landfill factor (updated 5 Dec 2026 from an unsourced 1.2: Malaysia's first Biennial Transparency Report (BTR1) to the UNFCCC, IPCC Tier 1 defaults, methane GWP 28; an estimate, 0.56 to 1.40 by landfill type). Leave the avoidable cost per kg unset until an assumption is entered.

## 6. Technical Constraints

| Component | Technology |
| --- | --- |
| Language | TypeScript (strict mode) |
| Framework | Next.js App Router and React |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Charts | Recharts |
| Storage | Bundled JSON seed data and browser localStorage |
| AI | OpenAI API via server-side route |
| Validation | Zod or equivalent typed validation |
| Source control | GitHub |
| Deployment | Vercel |

Suggested repository structure:

```text
brief.md
README.md
.env.example
app/
  page.tsx
  data-entry/page.tsx
  ai-advisor/page.tsx
  simulator/page.tsx
  api/insights/route.ts
components/
lib/
  calculations.ts
  validation.ts
  storage.ts
  types.ts
data/
  demo.json
```

Keep calculations, UI and AI integration separate. Use a shared client-side data store backed by localStorage. Handle browser hydration safely and recover gracefully from invalid or unavailable stored data.

## 7. Design Requirements

Use a professional light-themed government dashboard with navy blue, emerald green, white and restrained gold accents. Provide simple navigation, readable typography, responsive KPI cards and accessible charts. Use descriptive labels, keyboard-accessible controls and sufficient colour contrast. Avoid unnecessary animation and visual clutter.

## 8. Security and Deployment

- Use only synthetic or approved non-sensitive aggregate data. No inmate names, identifiers or confidential operational records.
- Keep API credentials server-side in Vercel environment variables. Never commit secrets to GitHub or expose them in client code.
- Include an `.env.example` with placeholder variables such as `OPENAI_API_KEY` and `OPENAI_MODEL`.
- Validate AI request payloads on the server, restrict input size and model output length, and handle API errors safely.
- Protect live AI usage with effective server-side rate limits and spending controls. If these cannot be provided, disable live AI on the public deployment and demonstrate it in a controlled environment.
- Treat AI output as untrusted advisory text; do not execute generated instructions.
- Document installation, configuration, demo reset and deployment steps in README.md.
- Deploy the GitHub repository to Vercel and verify the production build.

Browser storage is device-specific, can be cleared and is not a secure shared database. This MVP is not approved for live prison operations.

## 9. Acceptance Criteria

Version 1 is complete when:

- [ ] The deployed website opens successfully on desktop and mobile.
- [ ] All four pages are accessible through navigation.
- [ ] Five KPI cards and both waste charts render from the sample dataset.
- [ ] Adding, editing and deleting a valid record updates relevant KPIs and charts.
- [ ] Invalid entries are rejected with clear messages.
- [ ] Records persist after refresh and reset correctly to sample data.
- [ ] The simulator updates immediately; a 30% target on 1,053 kg/day produces about 316 kg/day prevented and 737 kg/day remaining.
- [ ] The AI advisor returns data-grounded recommendations when configured, and handles missing credentials and errors without crashing.
- [ ] Demo data, assumptions and estimated emissions are clearly labelled.
- [ ] No secrets or sensitive prison data appear in the repository or client bundle.
- [ ] Type checking, calculation tests and the production build pass.

## 10. Definition of Success

A prison officer can enter demonstration data, view updated sustainability performance, generate useful AI recommendations and simulate improvement targets within one simple web application.

The MVP demonstrates the potential of GREENPRISON AI to support financial efficiency, environmental sustainability and inmate rehabilitation, aligned with SDGs 12, 13 and 16. It does not claim that these outcomes have already been achieved.

**Development principle:** Build only what is required to demonstrate the agreed user stories. Do not add out-of-scope features without approval.

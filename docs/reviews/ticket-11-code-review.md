# Ticket 11: independent code review

**Date:** 3 Dec 2026
**Reviewer:** a fresh Claude review session that did not see the builder's reasoning. It read the code, `brief.md`, `ARCHITECTURE.md` and `AGENTS.md` cold.
**Caveat:** this is a **same-vendor review and a weaker check** than the book's ideal (4.7), which is a model from a different company such as ChatGPT Codex. A Codex review of the GitHub repo can still be added.
**Reviewer's checks:** `tsc`, `eslint` and 36/36 tests passed.
**Verdict:** meets the brief's core rules and the security checklist. Two medium findings should be fixed before acceptance.

| # | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| 1 | Medium | The AI insight used all records while the dashboard uses a date range, with no warning | Insight now saves its period. The Advisor and the dashboard panel say "Based on all records, X to Y, which may differ from the date range above" |
| 2 | Medium | Amber KPI card had a contrast ratio of 3.84:1, which fails WCAG AA | Amber darkened to `#8a6305` (above 4.5:1 with white text) |
| 3 | Low | Body size limit relied on `content-length`, and the length was counted in characters rather than bytes | Body is now read as a stream and stopped at 16 KB (bytes). Test added |
| 4 | Low | The rate limiter counts per server instance only | Already documented (D1 option A). README now says plainly not to set `AI_LIVE_ENABLED=true` on the public deployment |
| 5 | Low | A model answer with more than 6 items or 600 characters failed as bad output | Usable answers are now trimmed to the display limits before validation. Test added |
| 6 | Low | Saved data with two records on one date loaded quietly | Stored-state schema rejects duplicate dates, so the existing recovery path runs. Test added |
| 7 | Low | Saving happened inside a React state updater (a side effect) | Saving moved to an effect that runs after each change |
| 8 | Low | Simulator accepted fractional operating days | Whole days are now required, with a message. Test added |
| 9 | Low | "Demo" tags were fixed text, not based on the data | One data-based note above the KPI cards ("All figures…" or "N of M records…"). Insight panel shows "Uses demo data" only when demo rows exist |
| 10 | Low | Chart values were not available to screen readers | Hidden data table for the trend chart; text summary for the category chart |
| 11 | Low | A custom range with From after To gave no message | An error message now appears |

**After the fixes:** `tsc` and `eslint` are clean, 39/39 unit tests pass, the production build passes, and the browser smoke test passes 24/24.

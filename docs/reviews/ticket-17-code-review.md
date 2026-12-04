# Ticket 17 code review: insights shared, AI use limited

**Reviewer:** a fresh Claude Sonnet session, given the diff and the spec cold (4 Dec 2026).
**This is a same-vendor review** (Claude reviewing Claude's code), a weaker check than the different-vendor review that decision D3 prefers. Ticket 18 still includes an independent review.

The reviewer ran the type check, lint and tests (all passing) and read the changed code. It made no changes. It found no high-severity issues. It confirmed that the role is checked on the AI route and on both AI Advisor server actions, that the request accepts only a preset question (so a caller cannot send made-up figures or text), that live AI is switched off before any database write, that errors log only a name and code, that migration 0002 is safe on a table that already has rows, and that no personal data or secrets are stored or sent to the browser.

## Findings and what was done

| # | Severity | Finding | Response |
| --- | --- | --- | --- |
| 1 | Medium | Refused AI requests still counted toward the shared daily cap, so one person retrying could block everyone for a day | **Fixed.** A refused request is taken back out. Test: 120 refused requests from one person do not block a colleague |
| 2 | Medium | Old `ai_requests` rows were never removed, and the daily count had no index on `created_at` | **Fixed.** Rows older than a day are pruned on each request (tested). Migration 0002 (not yet applied anywhere, so regenerated) also adds an index on `ai_requests.created_at` |
| 3 | Medium | The rule-based example could be saved again and again, adding rows each time | **Fixed.** If the newest insight already has the same data, source, question and language, it is returned instead of saving another (tested). An example may still replace an older live AI answer; that is intended, since the newest insight is the one everyone sees, and live AI is off |
| 4 | Low | Missing tests for the AI Advisor actions | **Answered.** `tests/insights-db.test.ts` already covers signed-out, every role, an unknown question, no records and success; the new cap and dedupe tests were added there |
| 5 | Low | "No records yet" used up one of the person's AI requests | **Fixed.** Records are read before the limit is taken (tested) |
| 6 | Low | If saving fails after a paid model answer, the answer is lost | **Left.** Rare, and the user can retry; the error is logged with a reference. Revisit if live AI is switched on (D2) |
| 7 | Low | Colleagues' new insights appear only on navigation; dates compared as strings | **Answered and fixed.** The store also reloads when the tab comes back into view. Dates are now compared with `Date.parse` |
| 8 | Low | `rowToSaved` casts `source` and `question` without checking | **Left.** The database check constraints already limit both values |

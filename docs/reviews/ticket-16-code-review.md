# Ticket 16 code review: records shared across devices

**Reviewer:** a fresh Claude Sonnet session, given the diff and the spec cold (4 Dec 2026).
**This is a same-vendor review** (Claude reviewing Claude's code), a weaker check than the different-vendor review that decision D3 prefers. Ticket 18 still includes an independent review.

The reviewer ran the tests and read the changed code. It made no changes. It found no high-severity issues: every write action checks the role on the server, Zod runs again on the server, unknown fields (such as `isDemo`) are dropped, ids are checked, and logs hold no form data.

## Findings and what was done

| # | Severity | Finding | Response |
| --- | --- | --- | --- |
| 1 | Medium | Demo reset deleted and then inserted in two statements; a failure in between could leave no demo rows | **Fixed.** Rows are built and checked first; delete and insert run in one transaction (a neon-http batch; a normal transaction in tests) |
| 2 | Medium | Answers could arrive out of order, so a slow background reload could overwrite a newer save | **Fixed.** Only the answer to the latest request replaces the list, and background reloads wait while a change is running |
| 3 | Medium | A director opening `/data-entry` directly would see Edit and Delete | **Answered.** The page is already behind `RoleGate editRecords` (ticket 15), so a director gets "no access"; the server also refuses the write. The form also shows a read-only note and disables saving without the role |
| 4 | Medium | Refused figures without a field error (or a database check rule) showed the generic server-problem text | **Fixed.** A database check failure (23514) is reported as refused figures, with its own message |
| 5 | Low | AI Advisor still said "all records in this browser" | **Fixed** in English and Bahasa Malaysia |
| 6 | Low | A helper was exported from the `"use server"` file, which made it a callable action | **Fixed.** Moved to `lib/dates.ts` |
| 7 | Low | Server field messages must match the translation keys | **Answered.** They reuse the exact English strings that `translateKnown` maps |
| 8 | Low | The first list stayed until the tab was refocused, because the layout stays mounted | **Fixed.** The list reloads on each move between pages and when the tab becomes visible; every change returns the current list |
| 9 | Low | Two edits within the same millisecond would not be seen as a conflict | **Accepted.** Versions compare at millisecond precision |
| 10 | Low | Reset-created demo rows did not record who reset them | **Fixed.** `created_by` and `updated_by` hold the admin's id |
| 11 | — | Logging | **OK.** Only error name and code are logged |

## Tests

`tests/records.test.ts` (PGlite, built from the committed migrations): who and when on save, RM to whole sen and back, one record per date, edits refused against an old version, missing records, reset keeps staff records, and every action's role check (officer and admin write, director views only, signed-out refused, only admin resets), including server-side Zod, decimal places and future dates.

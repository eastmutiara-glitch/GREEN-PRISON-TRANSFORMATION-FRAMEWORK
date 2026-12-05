# Code review: dashboard restyle (PR 13)

Reviewer: Claude Sonnet (read-only review of e6a3e68..dbf320c).

Result: no blockers, no should-fix items. KPI maths and labels unchanged; demo-data note shows in the same cases (moved into the hero); no new hard-coded text; role-based nav untouched; decorative art `aria-hidden`; KPI art in a reserved strip so text never overlaps it; works at 390px; only the existing owner-supplied crest is used.

Nits, all fixed in the follow-up commit:

1. KPI "How is this calculated?" focus ring was gold on coloured cards (low contrast). Now white.
2. Active sidebar link had a `hover:bg-emerald` that did nothing over the gradient. Removed.
3. Dashboard page import order and a `</CardTitle>` line. Tidied.
4. Hero drawing group not indented. Tidied.

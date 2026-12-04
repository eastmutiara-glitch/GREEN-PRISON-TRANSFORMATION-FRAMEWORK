# Bahasa Malaysia wording: points for a native speaker to check (ticket 20)

All interface text is in [`lib/i18n/messages.ts`](../lib/i18n/messages.ts). The Bahasa Malaysia version was written by an AI assistant in formal Malaysian government style (not Indonesian). It has **not yet been checked by a native speaker**. Please check at least the terms below before the officer user test (ticket 19).

| English | Bahasa Malaysia used | Why it needs a check |
| --- | --- | --- |
| GREEN PRISON DASHBOARD | DASHBOARD PENJARA HIJAU | Owner's own wording. "Papan Pemuka" is used for the Dashboard menu item; confirm both can sit side by side. |
| Dashboard (menu) | Papan Pemuka | DBP term. Some agencies keep "Dashboard". |
| Waste diverted | Sisa diselamatkan | **Decided by the project owner, 4 Dec 2026.** "Diversion" is written as "penyelamatan sisa" or "sisa diselamatkan" throughout. |
| Resource recovery rate | Kadar pemulihan sumber | Alternative: "kadar perolehan semula sumber". |
| Inmates trained | Banduan dilatih | **Decided by the project owner, 4 Dec 2026:** use "banduan" everywhere. |
| Daily headcount (rule-based example) | Bilangan banduan harian | Follows the decision above. |
| Baseline | Garis asas | **Kept by the project owner, 4 Dec 2026.** |
| Prevention / diversion | Pencegahan sisa / penyelamatan sisa | Check these read naturally to kitchen officers. |
| Avoided expenditure | Perbelanjaan dielakkan | Check against finance wording used in the Department. |
| Intervention cost | Kos intervensi | |
| Est. emissions avoided | Anggaran pelepasan dielakkan | |
| Landfill | Tapak pelupusan | |
| Officer / Director / Admin | Pegawai / Pengarah / Pentadbir | Role names in the app. |
| Disable / Enable account | Nyahaktifkan / Aktifkan | |
| Work email | E-mel rasmi | "E-mel kerja" is the literal alternative. |
| Live AI | AI langsung | |
| Rule-based example · not AI | Contoh berasaskan peraturan · bukan AI | |
| N/A | T/B (tidak berkenaan) | |
| Pilot MVP | MVP Rintis | |
| Security (in "food safety and security") | keselamatan institusi | Added "institusi" to separate it from food safety. |
| Records table column "Recycl. kg" | Kitar sm. kg | Short form to fit the table. |

Kept in both languages: "Jabatan Penjara Malaysia" and the crest (the official name), "Penjara Kajang", "KPI", "RM", "kg", "tCO2e" and "Neon Console".

Not yet in Bahasa Malaysia:

- Live AI answers (live AI is switched off; the model is asked in English). The page says so when BM is chosen.
- An insight already saved in English stays in English until it is generated again. The page says so.
- The browser tab title stays "GREEN PRISON DASHBOARD".

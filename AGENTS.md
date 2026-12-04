# House rules: GREENPRISON AI

- Read `brief.md` and `ARCHITECTURE.md` first. Anything out of scope stays out.
- Discuss the approach and wait for the owner's OK before large or destructive changes.
- All KPI and simulator maths lives in `lib/calculations.ts`, with tests. The AI never calculates KPIs.
- Every sample figure is labelled demo data. Never present it as actual Kajang Prison results.
- Every emissions factor is cited or labelled as an assumption.
- Missing values stay `null`; never silently turn them into zero.
- No inmate names, IDs or confidential records, ever.
- API keys stay on the server. Never use `NEXT_PUBLIC_` for secrets.
- No push, deploy or repository creation without the owner's OK.
- One idea per commit; explain each change in plain English.
- Before calling work done: `npm run typecheck`, `npm test` and `npm run build` pass.

## Working with Neon (v1.1)

- The plan is in `ARCHITECTURE.md` section 15: Neon Postgres in the Singapore region, created through the Vercel integration.
- Coding agents may use the Neon CLI, skills and MCP server only against a development branch, never the production branch.
- The owner signs in to Neon (`neon login` or the MCP OAuth prompt) themselves. Agents never create accounts, accept plans or enter payment details.
- Production `DATABASE_URL` lives only in Vercel. Never paste a connection string or Neon API key into Git, chat, the browser or a `NEXT_PUBLIC_` variable.
- Schema changes go through Drizzle: `drizzle-kit generate`, review the SQL, branch the database, then migrate. Never `drizzle-kit push`.
- Store aggregated daily records only. No inmate names, IDs or other personal data in any table.
- Before using a Neon feature (Auth, Postgres and so on), read Neon's matching agent skill rather than relying on memory.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

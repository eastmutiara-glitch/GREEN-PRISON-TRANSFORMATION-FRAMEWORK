// Used by `npm run db:generate` (writes SQL to db/migrations for review) and `npm run db:migrate`.
// Generating needs no database. Migrating reads the URL from the environment, never from Git.
// Never use `drizzle-kit push`.
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});

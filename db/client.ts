// Server-only database client. DATABASE_URL comes from Vercel (or .env.local) and never reaches the browser.
import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export function getDb(url: string | undefined = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Add it in Vercel or .env.local; never commit it.");
  }
  return drizzle(neon(url), { schema });
}

// Fails if a server-only secret name or value appears in the browser bundle.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const needles = ["AI_GATEWAY_TOKEN", process.env.VERCEL_OIDC_TOKEN, "DATABASE_URL", process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED, "NEON_AUTH_COOKIE_SECRET", process.env.NEON_AUTH_COOKIE_SECRET].filter((s) => s && s.length > 6);
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const hits = walk(".next/static").filter((f) => needles.some((n) => readFileSync(f, "utf8").includes(n)));
if (hits.length) {
  console.error("Secret found in client bundle:", hits);
  process.exit(1);
}
console.log("Client bundle check passed: no secrets found.");

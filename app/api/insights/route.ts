import { getDb } from "@/db/client";
import { checkAccess } from "@/lib/auth/staff";
import { insightSource } from "@/lib/insight-source";
import { saveInsight, takeAiRequest } from "@/lib/insights-db";
import { handleInsights, liveEnabled } from "@/lib/insights-server";

function env(request: Request) {
  return {
    AI_LIVE_ENABLED: process.env.AI_LIVE_ENABLED,
    // Vercel adds a fresh token to every request. Local runs read it from `vercel env pull`.
    AI_GATEWAY_TOKEN: request.headers.get("x-vercel-oidc-token") ?? process.env.VERCEL_OIDC_TOKEN,
    AI_MODEL: process.env.AI_MODEL,
  };
}

/** 401 when signed out, 403 when the role may not generate insights. */
function denied(reason: "signed-out" | "no-role" | "forbidden"): Response {
  const status = reason === "signed-out" ? 401 : 403;
  const message = status === 401 ? "Sign in to use the AI Advisor." : "Your role cannot use the AI Advisor.";
  return Response.json({ code: status === 401 ? "SIGNED_OUT" : "FORBIDDEN", message }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Tells the page whether live AI is switched on. Reveals nothing else. Staff only. */
export async function GET(request: Request) {
  const access = await checkAccess("generateInsights");
  if (!access.ok) return denied(access.reason);
  return Response.json({ live: liveEnabled(env(request)) }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Live AI insight from the shared records (ticket 17): limited per user per hour and for all staff
 * per day, counted in Postgres; the answer is saved as the latest shared insight.
 */
export async function POST(request: Request) {
  // Defence in depth against cross-site requests (session cookies are SameSite=Lax already).
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ code: "FORBIDDEN", message: "Cross-site requests are not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const access = await checkAccess("generateInsights");
  if (!access.ok) return denied(access.reason);
  const userId = access.staff.userId;
  return handleInsights(request, {
    env: env(request),
    rateLimit: () => takeAiRequest(getDb(), userId),
    source: () => insightSource(getDb()),
    store: (insight, source, question) =>
      saveInsight(
        getDb(),
        {
          ...insight,
          source: "live-ai",
          question,
          dataFingerprint: source.dataFingerprint,
          periodFrom: source.metrics.periodFrom,
          periodTo: source.metrics.periodTo,
          lang: "en",
        },
        userId,
      ),
  });
}

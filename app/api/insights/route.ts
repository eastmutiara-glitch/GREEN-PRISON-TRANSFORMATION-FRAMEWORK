import { checkAccess } from "@/lib/auth/staff";
import { handleInsights, liveEnabled, makeInstanceLimiter } from "@/lib/insights-server";

const limiter = makeInstanceLimiter(5);

function env() {
  return {
    AI_LIVE_ENABLED: process.env.AI_LIVE_ENABLED,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };
}

/** 401 when signed out, 403 when the role may not generate insights; null when allowed. */
async function denied(): Promise<Response | null> {
  const access = await checkAccess("generateInsights");
  if (access.ok) return null;
  const status = access.reason === "signed-out" ? 401 : 403;
  const message = status === 401 ? "Sign in to use the AI Advisor." : "Your role cannot use the AI Advisor.";
  return Response.json({ code: status === 401 ? "SIGNED_OUT" : "FORBIDDEN", message }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Tells the page whether live AI is switched on. Reveals nothing else. Staff only. */
export async function GET() {
  const deny = await denied();
  if (deny) return deny;
  return Response.json({ live: liveEnabled(env()) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const deny = await denied();
  if (deny) return deny;
  return handleInsights(request, { env: env(), rateLimit: limiter });
}

import { handleInsights, liveEnabled, makeInstanceLimiter } from "@/lib/insights-server";

const limiter = makeInstanceLimiter(5);

function env() {
  return {
    AI_LIVE_ENABLED: process.env.AI_LIVE_ENABLED,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };
}

/** Tells the page whether live AI is switched on. Reveals nothing else. */
export async function GET() {
  return Response.json({ live: liveEnabled(env()) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  return handleInsights(request, { env: env(), rateLimit: limiter });
}

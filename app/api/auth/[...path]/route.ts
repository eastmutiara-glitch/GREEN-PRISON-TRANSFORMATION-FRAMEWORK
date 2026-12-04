// Neon Auth's API, passed through only for reading the session and signing out (lib/auth/paths.ts).
// Sign-in goes through the sign-in page's rate-limited server action; there is no public sign-up (D7).
import { isAllowedAuthPath } from "@/lib/auth/paths";
import { authConfigured, getAuth } from "@/lib/auth/server";

type Ctx = { params: Promise<{ path: string[] }> };

function make(method: "GET" | "POST") {
  return async (request: Request, ctx: Ctx) => {
    if (!authConfigured()) return Response.json({ error: "Sign-in is not set up on this deployment." }, { status: 503 });
    const { path } = await ctx.params;
    if (!isAllowedAuthPath(path)) return Response.json({ error: "Not found" }, { status: 404 });
    return getAuth().handler()[method](request, { params: Promise.resolve({ path }) });
  };
}

export const GET = make("GET");
export const POST = make("POST");

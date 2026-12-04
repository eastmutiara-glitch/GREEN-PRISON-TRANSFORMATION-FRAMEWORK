// First gate (Next.js 16 "proxy", formerly middleware): signed-out visitors are sent to /sign-in.
// This is only the quick check. Each page, server action and route checks the session and the
// role again on the server (lib/auth/staff.ts), because a proxy alone is not access control.
import { NextResponse, type NextRequest } from "next/server";
import { SIGN_IN_PATH } from "@/lib/auth/paths";
import { authConfigured, getAuth } from "@/lib/auth/server";

let gate: ((request: NextRequest) => Promise<NextResponse>) | null = null;

export default async function proxy(request: NextRequest) {
  if (!authConfigured()) {
    // Fail closed: with sign-in not set up, only the sign-in page (which explains this) is open.
    if (request.nextUrl.pathname === SIGN_IN_PATH) return NextResponse.next();
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return Response.json({ error: "Sign-in is not set up on this deployment." }, { status: 503 });
    }
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }
  // /api/insights answers 401/403 itself (JSON), instead of a redirect to the sign-in page.
  gate ??= getAuth().middleware({ loginUrl: SIGN_IN_PATH, publicRoutes: ["/api/insights"] });
  return gate(request);
}

export const config = {
  // Everything except Next.js assets and files with an extension (images, /mockups/index.html).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};

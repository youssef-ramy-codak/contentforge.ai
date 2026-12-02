import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

/**
 * Middleware (Next.js 16: proxy.ts) only needs to run where it can change the
 * outcome: the auth-protected app routes and the login/signup/forgot-password
 * routes it redirects authenticated users away from.
 *
 * Everything else is excluded so those requests never pay for the middleware
 * + Supabase auth round-trip:
 *  - /api/*            → every API route authenticates itself via its own
 *                        supabase.auth.getUser() call in the route handler;
 *                        middleware adds duplicate latency and was the main
 *                        contributor to 504 MIDDLEWARE_INVOCATION_TIMEOUT.
 *  - /auth/callback    → exchanges the OAuth/recovery code itself and must
 *                        never be redirected by this middleware.
 *  - /_next/static, /_next/image, favicon, images and all public pages
 *                        (/, /pricing, /terms, …) → static or public content,
 *                        no auth logic needed.
 *
 * Kept: /dashboard, /tools, /settings, /billing (PROTECTED_PREFIXES) and
 * /login, /signup, /forgot-password (AUTH_ROUTES) — the only paths
 * updateSession() acts on.
 */
export const config = {
  matcher: [
    // Protected app routes (plus their subpaths)
    "/dashboard/:path*",
    "/tools/:path*",
    "/settings/:path*",
    "/billing/:path*",
    // Bare prefixes too (exact /dashboard, /tools, /settings, /billing)
    "/dashboard",
    "/tools",
    "/settings",
    "/billing",
    // Auth routes (redirect authenticated users to /dashboard)
    "/login",
    "/signup",
    "/forgot-password",
  ],
};

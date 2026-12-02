import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/tools",
  "/settings",
  "/billing",
];

/**
 * Middleware runs inside Vercel's Edge routing layer with a strict execution
 * budget — a hung network call here surfaces to users as
 * `504 MIDDLEWARE_INVOCATION_TIMEOUT`. supabase.auth.getUser() is a network
 * round-trip to the Supabase Auth server; if that server is slow or
 * unreachable the await could otherwise hang indefinitely. Bound it so the
 * middleware always responds within this budget (fail fast, never hang).
 */
const AUTH_TIMEOUT_MS = 4000;

// Routes that redirect AUTHENTICATED users away to /dashboard.
// NOTE: /reset-password is intentionally NOT here — the auth callback
// exchanges the recovery code (making the user authenticated) and then
// redirects here to set the new password, so it must stay reachable
// for authenticated users too.
const AUTH_ROUTES = ["/login", "/signup", "/forgot-password"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anon) {
    return response;
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Bounded auth check: resolve the user, or fail fast (treated as logged
  // out). Never let a slow/unreachable auth server hang the middleware.
  let user = null;
  try {
    const userPromise = supabase.auth.getUser();
    // If the timeout wins the race below, the losing promise may still reject
    // later — attach a no-op handler so it can't surface as an unhandled
    // rejection in the edge runtime logs.
    userPromise.catch(() => {});
    const result = await Promise.race([
      userPromise,
      new Promise<"timeout">((resolve) =>
        setTimeout(() => resolve("timeout"), AUTH_TIMEOUT_MS),
      ),
    ]);
    if (result !== "timeout") {
      user = result.data.user ?? null;
    } else {
      console.error(
        "[middleware] Supabase auth.getUser() timed out after",
        AUTH_TIMEOUT_MS,
        "ms — treating request as unauthenticated",
      );
    }
  } catch (err) {
    // Network failure / invalid key: don't crash the request, degrade to
    // logged-out. Protected routes will bounce to /login.
    console.error("[middleware] Supabase auth.getUser() failed:", err);
  }

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => path === route || path.startsWith(`${route}/`),
  );

  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", path);
    return NextResponse.redirect(redirectUrl);
  }

  if (isAuthRoute && user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

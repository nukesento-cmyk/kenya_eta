// Next.js 16 "proxy" (formerly middleware). Runs before matching requests.
// 1. Refreshes the Supabase session and writes the refreshed auth cookies,
//    which Server Components can't do themselves (see lib/supabase/server.ts).
// 2. Navigation convenience: signed-out visitors to account pages go to
//    sign-in (and come back afterwards); signed-in users skip sign-in/sign-up.
// Real authorization still happens on the server in every page and action
// (requireUser / requireStaff); this is not a security boundary.
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Don't put code between createServerClient and this call: it is what
  // triggers the token refresh. getClaims() verifies the JWT locally when the
  // project uses asymmetric keys, so it's cheaper than getUser().
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;
  const { pathname, search } = request.nextUrl;

  if (!signedIn && PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectKeepingCookies(url, response);
  }

  if (signedIn && SIGNED_OUT_ONLY.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectKeepingCookies(url, response);
  }

  return response;
}

/** Pages that need an account. */
const PROTECTED_PREFIXES = ["/dashboard", "/cases", "/messages", "/account", "/org", "/admin", "/staff-verification", "/reset-password"];

/** Pages that make no sense once signed in. */
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up"];

/** A redirect must carry any refreshed session cookies, or the user is signed out. */
function redirectKeepingCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    // Everything except static assets, images and webhooks
    // (Paystack calls carry no session, so there's nothing to refresh).
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

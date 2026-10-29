// Next.js 16 "proxy" (formerly middleware). Runs before matching requests.
// Its only job: refresh the Supabase session and write the refreshed auth
// cookies, which Server Components can't do themselves (cookies are read-only
// there — see lib/supabase/server.ts). Authorization still happens on the
// server in each page/action via requireUser(); this is not an auth gate.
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
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, images and webhooks
    // (Paystack calls carry no session, so there's nothing to refresh).
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where links in sign-up and email-change emails land. Exchanges the code
 * for a session, then continues to `next` (a path on this site only).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requested = searchParams.get("next") ?? "/dashboard";
  // Only our own pages: "/x" but never "//other-site" or "https://…".
  const next = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/dashboard";

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Changing email asks you to confirm from both addresses; the first link
  // only carries a message saying so.
  const message = searchParams.get("message");
  if (message) {
    const url = new URL(next, origin);
    url.searchParams.set("notice", message);
    return NextResponse.redirect(url);
  }

  return NextResponse.redirect(`${origin}/sign-in?error=Verification+failed`);
}

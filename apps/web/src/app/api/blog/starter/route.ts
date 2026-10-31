import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStaffRole, roleHas } from "@/lib/permissions";
import { getAssignment, starterFor } from "@/features/blog/assignments";

/**
 * Downloads an assigned post's starting file (for when GitHub isn't set up,
 * or the writer prefers to work locally). Writers get their own; admins any.
 */
export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return new Response("Sign in first.", { status: 401 });
  const role = await getStaffRole(data.user.id);
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!roleHas(role, "blog.preview") || aal?.currentLevel !== "aal2") return new Response("Not allowed.", { status: 403 });

  const id = new URL(request.url).searchParams.get("id") ?? "";
  const a = /^[0-9a-f-]{36}$/i.test(id) ? await getAssignment(id) : null;
  if (!a) return new Response("Not found.", { status: 404 });
  if (a.assigneeUserId !== data.user.id && !roleHas(role, "blog.manage")) return new Response("Not allowed.", { status: 403 });

  return new Response(starterFor(a), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${a.slug}.mdx"`,
      "Cache-Control": "no-store",
    },
  });
}

import { getViewer } from "@/lib/auth";
import { roleHas } from "@/lib/permissions";

/** Writers and admins can read drafts on the site before they're published. */
export async function canPreviewDrafts() {
  const viewer = await getViewer();
  return !!viewer?.staffRole && roleHas(viewer.staffRole, "blog.preview");
}

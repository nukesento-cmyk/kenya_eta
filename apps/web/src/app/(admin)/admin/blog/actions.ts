"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaffWithRole } from "@/lib/auth";
import { roleHas } from "@/lib/permissions";
import { GitHubError, githubBase } from "@/lib/blog/github";
import { PublishError } from "@/lib/blog/publish";
import { readRawPosts } from "@/lib/blog/posts";
import { setPostsDraft } from "@/features/blog/publish";
import {
  AssignmentError,
  createAssignment,
  getAssignment,
  removeAssignment,
  startPullRequest,
} from "@/features/blog/assignments";

function back(params: { error?: string; done?: string }, section = "assignments"): never {
  const q = new URLSearchParams(params as Record<string, string>).toString();
  redirect(`/admin/blog?${q}#${section}`);
}

const list = (titles: string[]) => titles.map((t) => `"${t}"`).join(", ");

/** Admins publish one or more drafts together (the ticked boxes). */
export async function publishPostsAction(formData: FormData) {
  const { user } = await requireStaffWithRole("blog.manage");
  // "Publish all drafts" sends every draft; otherwise just the ticked ones.
  const keys =
    formData.get("all") === "yes"
      ? readRawPosts()
          .filter((p) => p.data.draft === true)
          .map((p) => `${p.stream}/${p.slug}`)
      : formData.getAll("post").map(String);
  if (formData.get("checked") !== "yes") {
    back({ error: "Confirm you've checked the posts against their sources before publishing." }, "posts");
  }
  let result: Awaited<ReturnType<typeof setPostsDraft>>;
  try {
    result = await setPostsDraft(user.id, keys, false);
  } catch (err) {
    if (err instanceof PublishError || err instanceof GitHubError) back({ error: err.message }, "posts");
    throw err;
  }
  revalidatePath("/blog", "layout");
  back(
    {
      done:
        result.mode === "github"
          ? `Published ${list(result.titles)}. Committed to ${githubBase()}; the posts go live when the site finishes redeploying (usually a few minutes).`
          : `Published ${list(result.titles)} on this computer: the files now say draft: false. Commit and push them to publish on the live site.`,
    },
    "posts",
  );
}

/** Admins take a published post back to draft. `key` is "stream/slug", bound by the page's button. */
export async function unpublishPostAction(key: unknown) {
  const { user } = await requireStaffWithRole("blog.manage");
  if (typeof key !== "string" || !/^[a-z]+\/[a-z0-9-]+$/.test(key)) back({ error: "Choose a post to unpublish." }, "posts");
  let result: Awaited<ReturnType<typeof setPostsDraft>>;
  try {
    result = await setPostsDraft(user.id, [key], true);
  } catch (err) {
    if (err instanceof PublishError || err instanceof GitHubError) back({ error: err.message }, "posts");
    throw err;
  }
  revalidatePath("/blog", "layout");
  back(
    {
      done:
        result.mode === "github"
          ? `Unpublished ${list(result.titles)}. It comes off the site when the redeploy finishes.`
          : `Unpublished ${list(result.titles)} on this computer. Commit and push the file to take it off the live site.`,
    },
    "posts",
  );
}

export async function assignPostAction(formData: FormData) {
  const { user } = await requireStaffWithRole("blog.manage");
  const field = (k: string) => String(formData.get(k) ?? "");
  try {
    await createAssignment(user.id, {
      section: field("section"),
      title: field("title"),
      question: field("question"),
      assigneeUserId: field("assignee"),
      dueOn: field("dueOn"),
      brief: field("brief"),
    });
  } catch (err) {
    if (err instanceof AssignmentError) back({ error: err.message });
    throw err;
  }
  back({ done: `Assigned "${field("title").trim()}".` });
}

export async function removeAssignmentAction(formData: FormData) {
  const { user } = await requireStaffWithRole("blog.manage");
  await removeAssignment(user.id, String(formData.get("id") ?? ""));
  back({ done: "Assignment removed. Any file or pull request already started stays in GitHub." });
}

export async function openPullRequestAction(formData: FormData) {
  const { user, role } = await requireStaffWithRole("blog.preview");
  const id = String(formData.get("id") ?? "");
  const a = await getAssignment(id);
  // Writers can only start their own posts; admins can start any.
  if (!a || (a.assigneeUserId !== user.id && !roleHas(role, "blog.manage"))) back({ error: "That isn't one of your posts." });
  let url = "";
  try {
    url = await startPullRequest(user.id, id);
  } catch (err) {
    if (err instanceof AssignmentError || err instanceof GitHubError) back({ error: err.message });
    throw err;
  }
  back({ done: `Pull request opened: ${url}` });
}

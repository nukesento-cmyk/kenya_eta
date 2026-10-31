import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { auditLogs } from "@etahelp/db";
import { db } from "@/lib/db";
import { CONTENT_DIR, parseRawPost, postRepoPath, readRawPosts } from "@/lib/blog/posts";
import { checkPost, type Stream } from "@/lib/blog/schema";
import { changeProblems, draftsLinkedFrom, PublishError, publishedLinkingTo, setFrontmatter } from "@/lib/blog/publish";
import { commitRepoFiles, githubBase, githubConfigured, readRepoFile } from "@/lib/blog/github";

/**
 * Where publishing writes:
 * - "github": a commit to the base branch; the site redeploys with the change.
 * - "local":  the file on this computer (only under `pnpm dev`); commit and
 *             push it yourself to publish on the live site.
 * - null:     nowhere. The live site's files are read-only, so publishing
 *             from the live staff page needs GitHub set up.
 */
export type PublishMode = "github" | "local" | null;

export function publishMode(): PublishMode {
  if (githubConfigured()) return "github";
  if (process.env.NODE_ENV === "development") return "local";
  return null;
}

const MAX_SHOWN = 6;
function blocked(message: string, problems: string[]): never {
  const shown = problems.slice(0, MAX_SHOWN);
  const more = problems.length > MAX_SHOWN ? ` (and ${problems.length - MAX_SHOWN} more)` : "";
  throw new PublishError(`${message}: ${shown.join("; ")}${more}`, problems);
}

/**
 * Publishes (`draft = false`) or unpublishes (`draft = true`) posts, all in one
 * change. Publishing brings along the drafts a post links to, since a live
 * post can't link to a draft. Refuses anything else that would stop the site
 * building.
 */
export async function setPostsDraft(
  actorUserId: string,
  keys: string[],
  draft: boolean,
): Promise<{ mode: Exclude<PublishMode, null>; where: string; titles: string[] }> {
  const mode = publishMode();
  if (!mode) {
    throw new PublishError(
      "Publishing from here needs GitHub set up (BLOG_GITHUB_TOKEN and BLOG_GITHUB_REPO). Until then, set draft: false in the file and merge it.",
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  const posts = readRawPosts();
  const chosen = [...new Set(keys)];
  // Publishing: add the drafts the chosen posts link to (and those they link to).
  const unique = draft ? chosen : [...new Set(chosen.flatMap((k) => [k, ...draftsLinkedFrom(posts, k)]))];
  if (unique.length === 0) throw new PublishError(draft ? "Choose a post to unpublish." : "Choose at least one post to publish.");

  const targets = unique.map((k) => {
    const p = posts.find((x) => `${x.stream}/${x.slug}` === k);
    if (!p) throw new PublishError(`There's no post ${k}.`);
    return p;
  });
  const already = targets.filter((p) => (p.data.draft === true) === draft);
  if (already.length) {
    throw new PublishError(`Already ${draft ? "a draft" : "published"}: ${already.map((p) => p.slug).join(", ")}.`);
  }

  if (draft) {
    // Unpublishing would leave live posts linking to a draft.
    for (const p of targets) {
      const linking = publishedLinkingTo(posts, `${p.stream}/${p.slug}`).filter((k) => !unique.includes(k));
      if (linking.length) blocked(`Live posts link to ${p.slug}; unpublish them too or remove the links first`, linking);
    }
  }
  const problems = changeProblems(posts, unique, draft, today);
  if (problems.length) blocked(draft ? "Can't unpublish yet" : "Not ready to publish", problems);

  // The new file text, starting from the latest version where it's stored.
  const files = await Promise.all(
    targets.map(async (p) => {
      const path = postRepoPath(p);
      const current = mode === "github" ? await readRepoFile(path) : readFileSync(join(CONTENT_DIR, p.stream, `${p.slug}.mdx`), "utf8");
      const firstPublish = !draft && parseRawPost(p.stream as Stream, p.slug, current).data.draft === true;
      const content = setFrontmatter(current, { draft, published: firstPublish ? today : undefined });
      // GitHub's copy can be newer than this server's: check what will actually be committed.
      const own = checkPost(parseRawPost(p.stream as Stream, p.slug, content), today);
      if (own.length) blocked(`The latest ${p.slug} on ${mode === "github" ? githubBase() : "this computer"} has problems`, own);
      return { post: p, path, content };
    }),
  );

  const titles = targets.map((p) => String(p.data.title ?? p.slug));
  let where: string;
  if (mode === "github") {
    const verb = draft ? "Unpublish" : "Publish";
    const message =
      files.length === 1 ? `Blog: ${verb.toLowerCase()} "${titles[0]}"` : `Blog: ${verb.toLowerCase()} ${files.length} posts\n\n${titles.map((t) => `- ${t}`).join("\n")}`;
    where = await commitRepoFiles(
      files.map((f) => ({ path: f.path, content: f.content })),
      message,
    );
  } else {
    for (const f of files) writeFileSync(join(CONTENT_DIR, f.post.stream, `${f.post.slug}.mdx`), f.content, "utf8");
    where = "this computer";
  }

  await db.insert(auditLogs).values(
    files.map((f) => ({
      actorUserId,
      action: draft ? "blog.unpublished" : "blog.published",
      targetType: "blog_post",
      targetId: null,
      metadata: { slug: f.post.slug, stream: f.post.stream, title: String(f.post.data.title ?? ""), mode, commit: mode === "github" ? where : null },
    })),
  );
  return { mode, where, titles };
}

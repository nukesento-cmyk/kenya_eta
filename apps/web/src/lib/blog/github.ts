/**
 * Optional GitHub connection for the staff Blog page. It lets a writer start a
 * post as a pull request, and an admin publish or unpublish posts (a commit to
 * the base branch, which redeploys the site). Needs
 *   BLOG_GITHUB_TOKEN  fine-grained token for this repository, with
 *                      Contents and Pull requests set to "Read and write"
 *   BLOG_GITHUB_REPO   "owner/repository"
 *   BLOG_GITHUB_BASE   branch the site deploys from (default "main")
 * Without them, staff download the starting file instead, and publishing
 * works only on a computer running `pnpm dev` (it edits the file there).
 */
export class GitHubError extends Error {}

export function githubConfigured() {
  return !!(process.env.BLOG_GITHUB_TOKEN && process.env.BLOG_GITHUB_REPO);
}

async function call(path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com/repos/${process.env.BLOG_GITHUB_REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.BLOG_GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new GitHubError(`GitHub said ${res.status}: ${(body as { message?: string }).message ?? "unknown error"}`);
  }
  return body as Record<string, unknown>;
}

export async function openPostPullRequest(input: {
  slug: string;
  path: string; // e.g. apps/web/content/blog/traveler/my-post.mdx
  content: string;
  title: string;
  body: string;
}): Promise<string> {
  if (!githubConfigured()) throw new GitHubError("GitHub isn't set up (BLOG_GITHUB_TOKEN and BLOG_GITHUB_REPO).");
  const base = process.env.BLOG_GITHUB_BASE || "main";
  const ref = (await call(`/git/ref/heads/${encodeURIComponent(base)}`)) as { object?: { sha?: string } };
  const sha = ref.object?.sha;
  if (!sha) throw new GitHubError(`Couldn't find the ${base} branch.`);

  const branch = `blog/${input.slug}-${Date.now().toString(36)}`;
  await call("/git/refs", { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }) });
  await call(`/contents/${input.path.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PUT",
    body: JSON.stringify({
      message: `Blog: start "${input.title}"`,
      content: Buffer.from(input.content, "utf8").toString("base64"),
      branch,
    }),
  });
  const pr = (await call("/pulls", {
    method: "POST",
    body: JSON.stringify({ title: `Blog draft: ${input.title}`, head: branch, base, body: input.body }),
  })) as { html_url?: string };
  if (!pr.html_url) throw new GitHubError("GitHub didn't return the pull request's address.");
  return pr.html_url;
}

export function githubBase() {
  return process.env.BLOG_GITHUB_BASE || "main";
}

const repoPath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** A file's current text on the base branch. */
export async function readRepoFile(path: string): Promise<string> {
  if (!githubConfigured()) throw new GitHubError("GitHub isn't set up (BLOG_GITHUB_TOKEN and BLOG_GITHUB_REPO).");
  const file = (await call(`/contents/${repoPath(path)}?ref=${encodeURIComponent(githubBase())}`)) as {
    content?: string;
    encoding?: string;
  };
  if (file.encoding !== "base64" || typeof file.content !== "string") {
    throw new GitHubError(`Couldn't read ${path} from GitHub.`);
  }
  return Buffer.from(file.content, "base64").toString("utf8");
}

/**
 * Commits changed files to the base branch as one commit, so posts published
 * together go live together. Fails if the branch only accepts pull requests
 * (branch protection); GitHub's message says so.
 */
export async function commitRepoFiles(files: { path: string; content: string }[], message: string): Promise<string> {
  if (!githubConfigured()) throw new GitHubError("GitHub isn't set up (BLOG_GITHUB_TOKEN and BLOG_GITHUB_REPO).");
  const base = githubBase();
  const ref = (await call(`/git/ref/heads/${encodeURIComponent(base)}`)) as { object?: { sha?: string } };
  const parent = ref.object?.sha;
  if (!parent) throw new GitHubError(`Couldn't find the ${base} branch.`);
  const commit = (await call(`/git/commits/${parent}`)) as { tree?: { sha?: string } };
  if (!commit.tree?.sha) throw new GitHubError(`Couldn't read the latest commit on ${base}.`);

  const tree = (await call("/git/trees", {
    method: "POST",
    body: JSON.stringify({
      base_tree: commit.tree.sha,
      tree: files.map((f) => ({ path: f.path, mode: "100644", type: "blob", content: f.content })),
    }),
  })) as { sha?: string };
  const created = (await call("/git/commits", {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [parent] }),
  })) as { sha?: string; html_url?: string };
  if (!created.sha) throw new GitHubError("GitHub didn't create the commit.");
  // Not forced: if someone pushed in the meantime, this fails instead of overwriting their work.
  await call(`/git/refs/heads/${encodeURIComponent(base)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: created.sha, force: false }),
  });
  return created.html_url ?? created.sha;
}

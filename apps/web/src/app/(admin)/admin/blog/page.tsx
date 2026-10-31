import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CircleAlert, CircleCheck, Download, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireStaffWithRole } from "@/lib/auth";
import { ROLE_LABELS, roleHas } from "@/lib/permissions";
import { blogProblems, readRawPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAMS, STREAM_LABELS, toPost } from "@/lib/blog/schema";
import { githubConfigured } from "@/lib/blog/github";
import { ASSIGNMENT_STATUS_LABELS, listAssignments, listBlogAuthors, postPath } from "@/features/blog/assignments";
import { draftReadiness, publishedLinkingTo } from "@/lib/blog/publish";
import { publishMode } from "@/features/blog/publish";
import { assignPostAction, openPullRequestAction, publishPostsAction, removeAssignmentAction, unpublishPostAction } from "./actions";

type Params = { error?: string; done?: string };

const STATUS_STYLE = {
  not_started: "bg-[var(--app-navy-tint)] text-[var(--color-primary)]",
  pull_request: "bg-[var(--app-navy-tint)] text-[var(--color-primary)]",
  draft: "bg-amber-50 text-amber-800",
  published: "bg-[var(--app-green-tint)] text-[var(--app-green-ink)]",
} as const;

async function AssignForm() {
  const authors = await listBlogAuthors();
  return (
    <form action={assignPostAction} className="app-card space-y-5 p-6">
      <div>
        <h2 className="font-semibold">Add a post</h2>
        <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
          Give it to a writer, or to yourself. They&apos;re emailed, and the post appears under their assignments with a
          ready-made starting file.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="blog-title" className="text-sm font-medium">Title</label>
          <input id="blog-title" name="title" required minLength={10} maxLength={90} className="app-input mt-1.5" />
        </div>
        <div>
          <label htmlFor="blog-section" className="text-sm font-medium">Section</label>
          <select id="blog-section" name="section" required defaultValue="" className="app-input mt-1.5">
            <option value="" disabled>
              Choose a section
            </option>
            {STREAMS.map((s) => (
              <optgroup key={s} label={STREAM_LABELS[s]}>
                {Object.entries(CATEGORIES[s]).map(([k, label]) => (
                  <option key={k} value={`${s}:${k}`}>
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="blog-question" className="text-sm font-medium">The question it answers</label>
        <input id="blog-question" name="question" required minLength={8} maxLength={200} placeholder="e.g. How long must my passport be valid to visit Kenya?" className="app-input mt-1.5" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="blog-assignee" className="text-sm font-medium">Writer</label>
          <select id="blog-assignee" name="assignee" required defaultValue="" className="app-input mt-1.5">
            <option value="" disabled>
              Choose a writer
            </option>
            {authors.map((a) => (
              <option key={a.userId} value={a.userId}>
                {a.fullName ? `${a.fullName} (${a.email})` : a.email} · {ROLE_LABELS[a.role]}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-[var(--color-muted-fg)]">
            Writers and admins. Make someone a writer on <Link href="/admin/staff" className="underline">Staff</Link>.
          </p>
        </div>
        <div>
          <label htmlFor="blog-due" className="text-sm font-medium">Due (optional)</label>
          <input id="blog-due" name="dueOn" type="date" className="app-input mt-1.5" />
        </div>
      </div>
      <div>
        <label htmlFor="blog-brief" className="text-sm font-medium">Brief (optional)</label>
        <textarea id="blog-brief" name="brief" rows={3} maxLength={2000} placeholder="Angle, sources to check, posts to link to…" className="app-input mt-1.5 py-2.5" />
      </div>
      <button className="btn-primary">Add and assign</button>
    </form>
  );
}

async function BlogStatus({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [{ user, role }, params] = await Promise.all([requireStaffWithRole("blog.preview"), searchParams]);
  const canManage = roleHas(role, "blog.manage");
  const github = githubConfigured();
  const assignments = await listAssignments(canManage ? {} : { onlyFor: user.id });
  const today = new Date().toISOString().slice(0, 10);
  const problems = blogProblems(today);
  const raw = readRawPosts();
  const mode = canManage ? publishMode() : null;
  const readiness = new Map(mode ? draftReadiness(raw, today).map((r) => [r.key, r] as const) : []);
  const anyDraft = raw.some((p) => p.data.draft === true);
  const posts = raw
    .map((raw) => {
      try {
        return toPost(raw);
      } catch {
        return null;
      }
    })
    .filter((p) => p !== null)
    .sort((a, b) => Number(b.draft) - Number(a.draft) || a.title.localeCompare(b.title));

  return (
    <div className="space-y-10">
      {params.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {params.error}
        </p>
      )}
      {params.done && (
        <p role="status" className="break-words rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {params.done}
        </p>
      )}

      {canManage && <AssignForm />}

      <section id="assignments" aria-labelledby="assignments-title" className="scroll-mt-24">
        <h2 id="assignments-title" className="mb-3 font-semibold">
          {canManage ? `Assignments (${assignments.length})` : `Your assignments (${assignments.length})`}
        </h2>
        {assignments.length === 0 ? (
          <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">
            {canManage ? "Nothing assigned yet. Add a post above." : "Nothing assigned to you yet. An admin will add posts here for you."}
          </p>
        ) : (
          <div className="app-card px-4 md:px-0">
            <table className="stack-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--app-line)] text-left">
                  <th className="px-4 py-3 font-medium">Post</th>
                  <th className="px-4 py-3 font-medium">Writer</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Next step</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                    <td data-label="Post" className="px-4 py-3">
                      <p className="font-medium">{a.title}</p>
                      <p className="text-xs text-[var(--color-muted-fg)]">{a.question}</p>
                      <p className="mt-1 text-xs text-[var(--color-muted-fg)]">
                        <code>{postPath(a).replace("apps/web/", "")}</code>
                        {a.dueOn && <> · due {a.dueOn}</>}
                      </p>
                      {a.brief && <p className="mt-1 text-xs italic text-[var(--color-muted-fg)]">{a.brief}</p>}
                    </td>
                    <td data-label="Writer" className="break-all px-4 py-3">
                      {a.assigneeName ?? a.assigneeEmail ?? "Removed from staff"}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[a.status]}`}>
                        {ASSIGNMENT_STATUS_LABELS[a.status]}
                      </span>
                    </td>
                    <td data-label="" className="space-y-2 px-4 py-3">
                      {(a.status === "draft" || a.status === "published") && (
                        <Link href={`/blog/${a.stream}/${a.slug}`} className="block text-[var(--color-primary)] underline">
                          {a.status === "draft" ? "Preview draft" : "View post"}
                        </Link>
                      )}
                      {a.pullRequestUrl && a.status !== "published" && (
                        <a href={a.pullRequestUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[var(--color-primary)] underline">
                          Pull request <ExternalLink aria-hidden="true" className="size-3.5" />
                        </a>
                      )}
                      {a.status === "not_started" && (canManage || a.assigneeUserId === user.id) && (
                        <>
                          {github && (
                            <form action={openPullRequestAction}>
                              <input type="hidden" name="id" value={a.id} />
                              <button className="btn-secondary min-h-0 px-3 py-1.5 text-xs">Start in GitHub</button>
                            </form>
                          )}
                          <a href={`/api/blog/starter?id=${a.id}`} className="flex items-center gap-1 text-[var(--color-primary)] underline">
                            <Download aria-hidden="true" className="size-3.5" /> Starting file
                          </a>
                        </>
                      )}
                      {canManage && a.status !== "published" && (
                        <form action={removeAssignmentAction}>
                          <input type="hidden" name="id" value={a.id} />
                          <button className="text-xs text-[var(--color-muted-fg)] underline">Remove</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="checks" className="app-card p-6">
        <h2 id="checks" className="flex items-center gap-2 font-semibold">
          {problems.length === 0 ? (
            <>
              <CircleCheck aria-hidden="true" className="size-5 text-[var(--app-green-ink)]" /> Every post passes the checks
            </>
          ) : (
            <>
              <CircleAlert aria-hidden="true" className="size-5 text-amber-700" /> {problems.length} problem
              {problems.length === 1 ? "" : "s"} to fix before the site can build
            </>
          )}
        </h2>
        {problems.length > 0 && (
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
            {problems.map((p) => (
              <li key={p} className="break-words">
                {p}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="posts" aria-labelledby="posts-title" className="scroll-mt-24">
        <h2 id="posts-title" className="mb-1 font-semibold">
          All posts ({posts.length})
        </h2>
        {canManage && (
          <p className="mb-3 text-sm text-[var(--color-muted-fg)]">
            {mode === "github"
              ? "Tick the drafts to publish, then Publish. Drafts they link to go live with them. It's committed to GitHub and goes live when the site redeploys."
              : mode === "local"
                ? "Tick the drafts to publish, then Publish. Drafts they link to go live with them. On this computer that edits the files; commit and push them to publish on the live site."
                : "To publish from here, set up GitHub (BLOG_GITHUB_TOKEN and BLOG_GITHUB_REPO). Until then, set draft: false in the post's file and merge it."}
          </p>
        )}
        <form action={publishPostsAction}>
          <div className="app-card px-4 md:px-0">
            <table className="stack-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--app-line)] text-left">
                  <th className="px-4 py-3 font-medium">Post</th>
                  <th className="px-4 py-3 font-medium">Section</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  {mode && <th className="px-4 py-3 font-medium">Publishing</th>}
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => {
                  const key = `${p.stream}/${p.slug}`;
                  const ready = readiness.get(key);
                  const linkedFrom = !p.draft && mode ? publishedLinkingTo(raw, key) : [];
                  return (
                    <tr key={p.href} className="border-b border-[var(--app-line)] align-top last:border-0">
                      <td data-label="Post" className="px-4 py-3">
                        <Link href={p.href} className="font-medium text-[var(--color-primary)] underline">
                          {p.title}
                        </Link>
                        <span className="block text-xs text-[var(--color-muted-fg)]">content/blog/{p.stream}/{p.slug}.mdx</span>
                      </td>
                      <td data-label="Section" className="px-4 py-3">
                        {STREAM_LABELS[p.stream]}
                        <span className="block text-xs text-[var(--color-muted-fg)]">{CATEGORIES[p.stream][p.category] ?? p.category}</span>
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        {p.draft ? (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Draft</span>
                        ) : (
                          <span className="rounded-full bg-[var(--app-green-tint)] px-2 py-0.5 text-xs font-medium text-[var(--app-green-ink)]">Published</span>
                        )}
                      </td>
                      <td data-label="Updated" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">
                        {String(p.updated ?? p.published ?? "—")}
                      </td>
                      {mode && (
                        <td data-label="Publishing" className="px-4 py-3">
                          {p.draft && ready ? (
                            <div className="space-y-1">
                              <label className="flex items-center gap-2">
                                <input type="checkbox" name="post" value={key} className="size-4" aria-label={`Publish ${p.title}`} />
                                <span>Publish</span>
                              </label>
                              {ready.problems.length === 0 && ready.together.length === 0 && (
                                <p className="text-xs text-[var(--app-green-ink)]">Ready</p>
                              )}
                              {ready.problems.length === 0 && ready.together.length > 0 && (
                                <p className="text-xs text-[var(--color-muted-fg)]">
                                  Ready. Goes live with the drafts it links to: {ready.together.map((k) => k.split("/")[1]).join(", ")}
                                </p>
                              )}
                              {ready.problems.length > 0 && (
                                <details className="text-xs text-amber-800">
                                  <summary className="cursor-pointer">Not ready: {ready.problems.length} to fix</summary>
                                  <ul className="mt-1 list-disc space-y-1 pl-4">
                                    {ready.problems.map((pr) => (
                                      <li key={pr} className="break-words">
                                        {pr}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                            </div>
                          ) : !p.draft ? (
                            <div className="space-y-1">
                              <button
                                formAction={unpublishPostAction.bind(null, key)}
                                formNoValidate
                                className="text-xs text-[var(--color-muted-fg)] underline"
                              >
                                Unpublish
                              </button>
                              {linkedFrom.length > 0 && (
                                <p className="text-xs text-[var(--color-muted-fg)]">
                                  Linked from live posts: {linkedFrom.map((k) => k.split("/")[1]).join(", ")}
                                </p>
                              )}
                            </div>
                          ) : null}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {mode && anyDraft && (
            <div className="app-card mt-4 space-y-4 p-5">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" name="checked" value="yes" required className="mt-0.5 size-4 shrink-0" />
                <span>
                  I&apos;ve checked these posts against their sources today. Each page will say it was checked on {today}.
                </span>
              </label>
              <div className="flex flex-wrap gap-3">
                <button className="btn-primary">Publish ticked posts</button>
                <button name="all" value="yes" className="btn-secondary">
                  Publish all drafts
                </button>
              </div>
            </div>
          )}
        </form>
      </section>

      <section aria-labelledby="how" className="max-w-2xl space-y-3 text-sm leading-6">
        <h2 id="how" className="font-semibold">How a post gets published</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>{canManage ? "An admin adds the post above and assigns it." : "An admin assigns you a post; it appears above."}</li>
          <li>
            Start it: {github ? "“Start in GitHub” opens a pull request with the starting file, or " : ""}download the starting file and
            add it to <code>apps/web/content/blog/</code> on a new branch.
          </li>
          <li>Write it, keeping <code>draft: true</code>. Preview it on the site while signed in; run <code>pnpm --filter web test</code> for the checks.</li>
          <li>An admin reviews and merges the pull request, then publishes the post from the list above (or sets <code>draft: false</code> in the file). It goes live on the next deploy.</li>
        </ol>
        <p className="text-[var(--color-muted-fg)]">The full guide is <code>docs/blog-writing.md</code> in the repository.</p>
      </section>
    </div>
  );
}

export default function AdminBlogPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div>
      <PageHeader title="Blog" description="Add posts, assign them to writers, and see what's ready to publish." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <BlogStatus searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

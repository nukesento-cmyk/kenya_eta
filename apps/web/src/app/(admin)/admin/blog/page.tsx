import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import { blogProblems, readRawPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAM_LABELS, toPost } from "@/lib/blog/schema";

async function BlogStatus() {
  await connection();
  await requireStaff("blog.preview");
  const problems = blogProblems();
  // Read without validating, so posts still list while something's wrong.
  const posts = readRawPosts()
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

      <section aria-labelledby="posts">
        <h2 id="posts" className="mb-3 font-semibold">
          Posts ({posts.length})
        </h2>
        <div className="app-card px-4 md:px-0">
          <table className="stack-table w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--app-line)] text-left">
                <th className="px-4 py-3 font-medium">Post</th>
                <th className="px-4 py-3 font-medium">Section</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="how" className="max-w-2xl space-y-3 text-sm leading-6">
        <h2 id="how" className="font-semibold">How to write and publish a post</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Copy an existing post in <code>apps/web/content/blog/traveler/</code> or <code>business/</code> on a new branch.</li>
          <li>Keep <code>draft: true</code> while you work. Drafts show here and on the site only for writers and admins.</li>
          <li>Run <code>pnpm --filter web test</code>: it runs the same checks as this page.</li>
          <li>Open a pull request. An admin reviews it, sets <code>draft: false</code> and merges; the post goes live on the next deploy.</li>
        </ol>
        <p className="text-[var(--color-muted-fg)]">The full guide is <code>docs/blog-writing.md</code> in the repository.</p>
      </section>
    </div>
  );
}

export default function AdminBlogPage() {
  return (
    <div>
      <PageHeader title="Blog" description="Every post, its status, and anything that would stop it from publishing." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <BlogStatus />
      </Suspense>
    </div>
  );
}

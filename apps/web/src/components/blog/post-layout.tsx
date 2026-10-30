import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CATEGORIES, STREAM_LABELS, type Post } from "@/lib/blog/schema";
import type { Cta } from "@/lib/blog/cta";

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * Answer first: title → answer box → TL;DR → table of contents → body →
 * related questions → what to do next. Single column, 680 px.
 */
export function PostLayout({
  post,
  related,
  cta,
  children,
}: {
  post: Post;
  related: Post[];
  cta: Cta;
  children: React.ReactNode;
}) {
  const category = CATEGORIES[post.stream][post.category];
  return (
    <article className="blog-fade mx-auto max-w-[680px] px-4 pb-24 pt-10 sm:px-0 sm:pt-14">
      {post.draft && (
        <p role="note" className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          Draft preview. Only staff who can preview the blog see this page.
        </p>
      )}

      <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-muted-fg)]">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/blog" className="blog-link">Guides</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/blog#${post.stream}-${post.category}`} className="blog-link">{category}</Link>
          </li>
        </ol>
      </nav>

      <h1 className="mt-4 font-serif text-[2.1rem] font-semibold leading-tight tracking-tight sm:text-[2.6rem]">{post.title}</h1>
      <p className="mt-3 text-sm text-[var(--color-muted-fg)]">
        {STREAM_LABELS[post.stream]} · Updated {formatDate(post.updated ?? post.published)} · {post.readingMinutes} min read
      </p>

      {/* The answer box: the direct answer, before anything else. */}
      <section aria-labelledby="answer-q" className="mt-8 rounded-2xl border-l-4 border-[var(--color-accent)] bg-[var(--app-navy-tint)] px-6 py-5">
        <h2 id="answer-q" className="text-sm font-semibold text-[var(--color-primary)]">
          {post.answer.question}
        </h2>
        <p className="mt-2 text-[1.05rem] leading-7">{post.answer.text}</p>
      </section>

      <section aria-labelledby="tldr" className="mt-8">
        <h2 id="tldr" className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-muted-fg)]">TL;DR</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7">
          {post.tldr.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <details className="group mt-8 rounded-xl border border-[var(--app-line)]">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-medium">
          On this page
          <ChevronDown aria-hidden="true" className="size-4 text-[var(--color-muted-fg)] transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <ol className="space-y-1.5 border-t border-[var(--app-line)] px-5 py-4 text-sm">
          {post.headings.map((h) => (
            <li key={h.id} className={h.depth === 3 ? "pl-4" : ""}>
              <a href={`#${h.id}`} className="blog-link">{h.text}</a>
            </li>
          ))}
        </ol>
      </details>

      <div className="mt-10">{children}</div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-14 border-t border-[var(--app-line)] pt-8">
          <h2 id="related" className="font-serif text-xl font-semibold">Related questions</h2>
          <ul className="mt-4 space-y-3">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={r.href} className="blog-link font-medium">{r.answer.question}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <aside aria-labelledby="next-step" className="mt-12 rounded-2xl bg-[var(--color-primary)] p-7 text-[var(--color-primary-fg)]">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-80">What to do next</p>
        <h2 id="next-step" className="mt-2 font-serif text-2xl font-semibold">{cta.title}</h2>
        <p className="mt-2 leading-7 opacity-90">{cta.body}</p>
        <Link
          href={cta.href}
          className="btn-primary mt-6 bg-[var(--color-primary-fg)] px-5 text-[var(--color-primary)] transition-transform duration-150 motion-safe:hover:-translate-y-px"
        >
          {cta.label} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </aside>
    </article>
  );
}

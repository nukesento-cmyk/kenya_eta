import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Share2,
} from "lucide-react";
import { CATEGORIES, STREAM_LABELS, type Post } from "@/lib/blog/schema";
import type { Cta } from "@/lib/blog/cta";
import { ReadingProgress } from "./reading-progress";
import { TableOfContents } from "./table-of-contents";
import { ShareRow } from "./share-row";

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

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
  const updated = post.updated ?? post.published;

  return (
    <>
      <ReadingProgress />

      <article className="blog-fade mx-auto w-full max-w-6xl px-5 pb-28 pt-10 sm:px-8 sm:pt-14 lg:px-10">
        {post.draft && (
          <p
            role="note"
            className="mb-10 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <span
              aria-hidden="true"
              className="mt-1.5 inline-block size-1.5 shrink-0 rounded-full bg-amber-500"
            />
            <span>
              <strong className="font-semibold">Draft preview.</strong> Only staff who can
              preview the blog see this page.
            </span>
          </p>
        )}

        {/* Header — narrower column, centered on mobile, left-aligned on desktop */}
        <header className="mx-auto max-w-[720px]">
          <nav aria-label="Breadcrumb" className="text-sm">
            <ol className="flex flex-wrap items-center gap-1 text-[var(--color-muted-fg)]">
              <li>
                <Link
                  href="/blog"
                  className="rounded-full px-2.5 py-1 transition-colors hover:bg-[var(--app-line)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
                >
                  Guides
                </Link>
              </li>
              <li aria-hidden="true" className="opacity-40">
                /
              </li>
              <li>
                <Link
                  href={`/blog#${post.stream}-${post.category}`}
                  className="rounded-full px-2.5 py-1 transition-colors hover:bg-[var(--app-line)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
                >
                  {category}
                </Link>
              </li>
            </ol>
          </nav>

          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-[var(--app-line)] bg-[var(--app-navy-tint)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--color-accent)]" />
            {STREAM_LABELS[post.stream]}
          </p>

          <h1 className="mt-4 font-serif text-[2.05rem] font-semibold leading-[1.08] tracking-[-0.015em] text-[var(--color-fg)] sm:text-[2.75rem]">
            {post.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[var(--color-muted-fg)]">
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden="true" className="size-3.5" />
              {post.readingMinutes} min read
            </span>
            <span aria-hidden="true" className="opacity-30">
              ·
            </span>
            <span>
              Updated{" "}
              <time dateTime={updated} className="text-[var(--color-fg)]">
                {formatDate(updated)}
              </time>
            </span>
            <span aria-hidden="true" className="opacity-30">
              ·
            </span>
            <ShareRow title={post.title} />
          </div>
        </header>

        {/* Two-column: content + sticky rail */}
        <div className="mt-10 mx-auto grid max-w-[1100px] grid-cols-1 gap-12 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
          <div className="mx-auto w-full max-w-[720px] lg:mx-0">
            {/* Answer box */}
            <section
              aria-labelledby="answer-q"
              className="relative overflow-hidden rounded-2xl border border-[var(--app-line)] bg-gradient-to-b from-[var(--app-navy-tint)] to-[var(--color-bg)] px-6 py-6 shadow-[0_1px_0_0_var(--app-line),0_12px_32px_-24px_rgba(0,0,0,0.25)] sm:px-7 sm:py-7"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[3px] bg-[var(--color-accent)]"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-muted-fg)]">
                  The answer
                </p>
                {post.sources.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-line)] bg-[var(--color-bg)]/70 px-2 py-0.5 text-[11px] font-medium text-[var(--color-muted-fg)]">
                    <Check aria-hidden="true" className="size-3 text-emerald-500" />
                    Verified {formatDate(updated)}
                  </span>
                )}
              </div>
              <h2
                id="answer-q"
                className="mt-2 font-serif text-lg font-semibold leading-snug text-[var(--color-primary)] sm:text-xl"
              >
                {post.answer.question}
              </h2>
              <p className="mt-3 text-[1.05rem] leading-7 text-[var(--color-fg)]">
                {post.answer.text}
              </p>

              {post.sources.length > 0 && (
                <details className="group mt-5 border-t border-[var(--app-line)] pt-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-medium text-[var(--color-muted-fg)] transition-colors hover:text-[var(--color-fg)]">
                    <span>
                      {post.sources.length} source{post.sources.length === 1 ? "" : "s"} cited
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="size-3.5 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <ul className="mt-3 space-y-1.5 text-xs leading-5 text-[var(--color-muted-fg)]">
                    {post.sources.map((s) => (
                      <li key={s.url}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline decoration-[var(--app-line-strong)] underline-offset-2 transition-colors hover:text-[var(--color-fg)]"
                        >
                          {s.title}
                          <ExternalLink aria-hidden="true" className="size-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

            {/* TL;DR */}
            <section
              aria-labelledby="tldr"
              className="mt-8 rounded-2xl border border-[var(--app-line)] bg-[var(--color-bg)] px-6 py-5"
            >
              <h2
                id="tldr"
                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-muted-fg)]"
              >
                TL;DR
              </h2>
              <ol className="mt-3 space-y-3 text-[0.98rem] leading-7 text-[var(--color-fg)]">
                {post.tldr.map((t, i) => (
                  <li key={t} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--app-navy-tint)] font-serif text-xs font-semibold text-[var(--color-primary)]"
                    >
                      {i + 1}
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Mobile TOC — collapsed */}
            <details className="group mt-8 rounded-2xl border border-[var(--app-line)] bg-[var(--color-bg)] lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-6 py-4 text-sm font-medium text-[var(--color-fg)] transition-colors hover:bg-[var(--app-line)]/40">
                <span className="inline-flex items-center gap-2">
                  <BookOpen aria-hidden="true" className="size-4 text-[var(--color-muted-fg)]" />
                  On this page
                  <span className="rounded-full bg-[var(--app-line)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-muted-fg)]">
                    {post.headings.length}
                  </span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 text-[var(--color-muted-fg)] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <ol className="space-y-1 border-t border-[var(--app-line)] px-4 py-4 text-sm">
                {post.headings.map((h) => (
                  <li key={h.id} className={h.depth === 3 ? "pl-4" : ""}>
                    <a
                      href={`#${h.id}`}
                      className="block rounded-md px-2 py-1.5 text-[var(--color-muted-fg)] transition-colors hover:bg-[var(--app-line)]/60 hover:text-[var(--color-fg)]"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </details>

            {/* Body */}
            <div
              className="prose-blog mt-12 text-[1.02rem] leading-[1.78] text-[var(--color-fg)]
                [&_h2]:mt-14 [&_h2]:font-serif [&_h2]:text-[1.6rem] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-tight [&_h2]:scroll-mt-28
                [&_h3]:mt-10 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:scroll-mt-28
                [&_p]:mt-5 [&_p]:leading-[1.78]
                [&_p:first-of-type]:text-[1.08rem] [&_p:first-of-type]:leading-[1.75]
                [&_ul]:mt-5 [&_ul]:list-disc [&_ul]:pl-6
                [&_ol]:mt-5 [&_ol]:list-decimal [&_ol]:pl-6
                [&_li]:mt-2
                [&_blockquote]:mt-8 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--color-accent)] [&_blockquote]:pl-5 [&_blockquote]:font-serif [&_blockquote]:text-[1.15rem] [&_blockquote]:italic [&_blockquote]:text-[var(--color-primary)]
                [&_code]:rounded [&_code]:bg-[var(--app-line)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em]
                [&_pre]:mt-6 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-[var(--app-line)] [&_pre]:bg-[var(--app-navy-tint)] [&_pre]:p-4
                [&_a]:underline [&_a]:decoration-[var(--app-line-strong)] [&_a]:underline-offset-[3px] [&_a]:transition-colors hover:[&_a]:text-[var(--color-primary)]
                [&_img]:mt-8 [&_img]:rounded-xl [&_img]:border [&_img]:border-[var(--app-line)]
                [&_hr]:my-12 [&_hr]:border-[var(--app-line)]"
            >
              {children}
            </div>

            {/* Related */}
            {related.length > 0 && (
              <section
                aria-labelledby="related"
                className="mt-16 border-t border-[var(--app-line)] pt-10"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h2 id="related" className="font-serif text-2xl font-semibold tracking-tight">
                    Related questions
                  </h2>
                  <Link
                    href="/blog"
                    className="text-sm font-medium text-[var(--color-muted-fg)] transition-colors hover:text-[var(--color-primary)]"
                  >
                    All guides
                  </Link>
                </div>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {related.map((r) => (
                    <li key={r.slug}>
                      <Link
                        href={r.href}
                        className="group flex h-full flex-col justify-between gap-4 rounded-xl border border-[var(--app-line)] bg-[var(--color-bg)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--app-line-strong)] hover:shadow-[0_10px_30px_-20px_rgba(0,0,0,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] motion-reduce:hover:translate-y-0"
                      >
                        <span className="text-[0.98rem] font-medium leading-snug text-[var(--color-fg)]">
                          {r.answer.question}
                        </span>
                        <span className="flex items-center justify-between gap-3 text-xs text-[var(--color-muted-fg)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock aria-hidden="true" className="size-3" />
                            {r.readingMinutes} min
                          </span>
                          <ArrowUpRight
                            aria-hidden="true"
                            className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--color-primary)] motion-reduce:transition-none"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* CTA */}
            <aside
              aria-labelledby="next-step"
              className="relative mt-14 overflow-hidden rounded-2xl bg-[var(--color-primary)] p-8 text-[var(--color-primary-fg)] shadow-[0_30px_60px_-40px_rgba(0,0,0,0.55)]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-[var(--color-primary-fg)]/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-10 size-48 rounded-full bg-[var(--color-primary-fg)]/5 blur-2xl"
              />
              <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em] opacity-80">
                What to do next
              </p>
              <h2
                id="next-step"
                className="relative mt-2 font-serif text-2xl font-semibold leading-snug"
              >
                {cta.title}
              </h2>
              <p className="relative mt-2 max-w-lg leading-7 opacity-90">{cta.body}</p>
              <div className="relative mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={cta.href}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-fg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary)] transition-all duration-150 hover:-translate-y-px hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-primary)] motion-reduce:hover:translate-y-0"
                >
                  {cta.label}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-primary-fg)]/25 px-4 py-2 text-sm font-medium text-[var(--color-primary-fg)]/90 transition-colors hover:bg-[var(--color-primary-fg)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-primary)]"
                >
                  Browse all guides
                </Link>
              </div>
            </aside>
          </div>

          {/* Sticky TOC rail (desktop) */}
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <TableOfContents headings={post.headings} />
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
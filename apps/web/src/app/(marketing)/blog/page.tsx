import type { Metadata } from "next";
import Link from "next/link";
import { publishedPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAMS, STREAM_LABELS } from "@/lib/blog/schema";

export const metadata: Metadata = {
  title: "Kenya eTA guides",
  description: "Straight answers about Kenya eTA documents, fees and timing, for travelers and for the businesses that send them.",
  alternates: { canonical: "/blog" },
};

// Organised by category, not by date: readers come with a question and scan
// for it. No search, no pagination.
export default function BlogIndexPage() {
  const posts = publishedPosts();

  return (
    <div className="blog-fade mx-auto max-w-[680px] px-4 pb-24 pt-14 sm:px-0">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Kenya eTA guides</h1>
      <p className="mt-3 leading-7 text-[var(--color-muted-fg)]">
        Short, direct answers. Each guide starts with the answer, then explains.
      </p>

      {posts.length === 0 ? (
        <p className="mt-12 rounded-2xl border border-[var(--app-line)] p-8 text-center text-[var(--color-muted-fg)]">
          Our first guides are being reviewed and will appear here soon. Meanwhile, see{" "}
          <Link href="/faq" className="blog-link text-[var(--color-primary)]">frequently asked questions</Link>.
        </p>
      ) : (
        STREAMS.map((stream) => {
          const inStream = posts.filter((p) => p.stream === stream);
          if (inStream.length === 0) return null;
          return (
            <section key={stream} aria-labelledby={`${stream}-title`} className="mt-14">
              <h2 id={`${stream}-title`} className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-muted-fg)]">
                {STREAM_LABELS[stream]}
              </h2>
              {Object.entries(CATEGORIES[stream]).map(([key, label]) => {
                const inCategory = inStream.filter((p) => p.category === key);
                if (inCategory.length === 0) return null;
                return (
                  <section key={key} id={`${stream}-${key}`} aria-labelledby={`${stream}-${key}-title`} className="mt-8 scroll-mt-28">
                    <h3 id={`${stream}-${key}-title`} className="font-serif text-2xl font-semibold tracking-tight">
                      {label}
                    </h3>
                    <ul className="mt-4 divide-y divide-[var(--app-line)] border-y border-[var(--app-line)]">
                      {inCategory.map((p) => (
                        <li key={p.slug}>
                          <Link href={p.href} className="group block py-4">
                            <span className="blog-link font-medium">{p.title}</span>
                            <span className="mt-1 block text-sm leading-6 text-[var(--color-muted-fg)]">{p.answer.question}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </section>
          );
        })
      )}
    </div>
  );
}

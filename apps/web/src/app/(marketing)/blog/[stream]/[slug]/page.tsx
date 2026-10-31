import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getActiveBrand } from "@/lib/brand-resolver";
import { allPosts, findPost, publishedPosts } from "@/lib/blog/posts";
import { CATEGORIES, relatedPosts, type Post } from "@/lib/blog/schema";
import { ctaFor } from "@/lib/blog/cta";
import { canPreviewDrafts } from "@/lib/blog/preview";
import { absoluteUrl } from "@/lib/site-url";
import { jsonLd } from "@/lib/json-ld";
import { PostBody } from "@/components/blog/mdx";
import { PostLayout } from "@/components/blog/post-layout";

type Params = { stream: string; slug: string };

// Published posts are built ahead of time; drafts render on request, for
// writers only. (One placeholder keeps the build happy while every post is
// still a draft.)
export function generateStaticParams(): Params[] {
  const posts = publishedPosts().map((p) => ({ stream: p.stream, slug: p.slug }));
  return posts.length ? posts : [{ stream: "traveler", slug: "none-published-yet" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { stream, slug } = await params;
  const post = findPost(stream, slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: post.href },
    robots: post.draft ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      url: post.href,
      publishedTime: post.published,
      modifiedTime: post.updated ?? post.published,
      tags: post.tags,
    },
  };
}

function structuredData(post: Post) {
  const { config } = getActiveBrand();
  const url = absoluteUrl(post.href);
  const category = CATEGORIES[post.stream][post.category];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        url,
        mainEntityOfPage: url,
        datePublished: post.published,
        dateModified: post.updated ?? post.published,
        keywords: post.tags.join(", "),
        citation: post.sources.map((s) => s.url),
        articleSection: category,
        publisher: { "@type": "Organization", name: config.legalEntity.replace(/\.$/, ""), url: absoluteUrl("/") },
        author: { "@type": "Organization", name: config.displayName },
      },
      // The answer box, marked up so answer engines can quote it directly.
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: post.answer.question,
            acceptedAnswer: { "@type": "Answer", text: post.answer.text },
          },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Guides", item: absoluteUrl("/blog") },
          { "@type": "ListItem", position: 2, name: category, item: absoluteUrl(`/blog#${post.stream}-${post.category}`) },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
}

async function PostView({ post }: { post: Post }) {
  const related = relatedPosts(post, allPosts());
  const cta = ctaFor(getActiveBrand().slug, post.stream, post.next);
  return (
    <>
      {!post.draft && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData(post))} />}
      <PostLayout post={post} related={related} cta={cta}>
        <PostBody post={post} />
      </PostLayout>
    </>
  );
}

async function DraftGate({ post }: { post: Post }) {
  await connection();
  if (!(await canPreviewDrafts())) notFound();
  return <PostView post={post} />;
}

async function PostRoute({ params }: { params: Promise<Params> }) {
  const { stream, slug } = await params;
  const post = findPost(stream, slug);
  if (!post) notFound();
  return post.draft ? <DraftGate post={post} /> : <PostView post={post} />;
}

export default function PostPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-[60vh] max-w-[680px]" />}>
      <PostRoute params={params} />
    </Suspense>
  );
}

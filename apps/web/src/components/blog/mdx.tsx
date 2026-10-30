import { isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { compileMDX } from "next-mdx-remote/rsc";
import { TriangleAlert } from "lucide-react";
import { slugify, type Post } from "@/lib/blog/schema";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** The one "common mistake" callout, its words taken from the frontmatter. */
function CommonMistake({ mistake }: { mistake: Post["mistake"] }) {
  return (
    <aside aria-label="Common mistake" className="not-prose my-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-900">
        <TriangleAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Common mistake
      </p>
      <p className="mt-2 font-semibold text-amber-950">{mistake.title}</p>
      <p className="mt-1 text-[0.95rem] leading-7 text-amber-950/90">{mistake.body}</p>
    </aside>
  );
}

/** Renders a post's MDX body with the blog's components. */
export async function PostBody({ post }: { post: Post }) {
  const { content } = await compileMDX({
    source: post.body,
    options: { parseFrontmatter: false },
    components: {
      h2: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
      h3: ({ children }) => <h3 id={slugify(textOf(children))}>{children}</h3>,
      a: ({ href = "", children }) =>
        href.startsWith("/") ? (
          <Link href={href}>{children}</Link>
        ) : (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
      table: ({ children }) => (
        <div className="my-6 overflow-x-auto">
          <table>{children}</table>
        </div>
      ),
      CommonMistake: () => <CommonMistake mistake={post.mistake} />,
    },
  });
  return <div className="blog-prose">{content}</div>;
}

/**
 * The blog's rules, in one place. Pure (no file system, no framework), so the
 * validator is unit-tested and the same checks run at build time.
 */

export const STREAMS = ["traveler", "business"] as const;
export type Stream = (typeof STREAMS)[number];

export const STREAM_LABELS: Record<Stream, string> = {
  traveler: "For travelers",
  business: "For businesses",
};

/** The index is organised by these, in this order. */
export const CATEGORIES: Record<Stream, Record<string, string>> = {
  traveler: {
    documents: "Documents and photos",
    applying: "Filling in your application",
    fees: "Fees and payments",
    "before-you-travel": "Before you travel",
  },
  business: {
    "group-travel": "Group and event travel",
    "managing-travelers": "Managing travelers' documents",
    "working-with-us": "Working with us",
  },
};

/** Pages a post can point readers to as "the product". */
export const PRODUCT_PATHS = ["/how-it-works", "/pricing", "/cases/new", "/business-demo"] as const;

/** Posts must read well under every brand, so they never name one. */
export const BRAND_NAMES = ["eTAhelp", "KenyaETA", "Kenya ETA Help"];

export type Frontmatter = {
  title: string;
  description: string;
  category: string;
  tags: string[];
  related: string[];
  answer: { question: string; text: string };
  tldr: string[];
  mistake: { title: string; body: string };
  published: string;
  updated?: string;
  draft?: boolean;
  next?: { title?: string; body?: string; href: string; label?: string };
};

export type RawPost = {
  stream: Stream;
  slug: string;
  file: string;
  data: Record<string, unknown>;
  body: string;
};

export type Post = {
  stream: Stream;
  slug: string;
  href: string;
  body: string;
  draft: boolean;
  readingMinutes: number;
  headings: { depth: 2 | 3; text: string; id: string }[];
} & Frontmatter;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Body without fenced code blocks, so examples inside them aren't counted. */
function prose(body: string) {
  return body.replace(/```[\s\S]*?```/g, "");
}

export function extractHeadings(body: string): Post["headings"] {
  const out: Post["headings"] = [];
  for (const line of prose(body).split("\n")) {
    const m = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      const text = m[2].replace(/[*_`]/g, "");
      out.push({ depth: m[1].length as 2 | 3, text, id: slugify(text) });
    }
  }
  return out;
}

/** Internal links in the body: markdown [text](/path) and <a href="/path">. */
export function extractLinks(body: string): string[] {
  const text = prose(body);
  const links = [
    ...[...text.matchAll(/\]\((\/[^)\s#]*)(?:#[^)\s]*)?\)/g)].map((m) => m[1]),
    ...[...text.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]),
  ];
  return links.map((l) => l.replace(/\/$/, "") || "/");
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Checks one post's frontmatter and body on their own. */
export function checkPost(p: RawPost): string[] {
  const e: string[] = [];
  const d = p.data;
  const where = `${p.stream}/${p.slug}`;
  const add = (msg: string) => e.push(`${where}: ${msg}`);

  if (!SLUG.test(p.slug)) add("file name must be lowercase-words-with-dashes.mdx");

  const title = str(d.title);
  if (title.length < 10 || title.length > 90) add("title is required (10–90 characters)");
  const description = str(d.description);
  if (description.length < 50 || description.length > 160) add("description is required (50–160 characters, used by search engines)");

  if (!Object.hasOwn(CATEGORIES[p.stream], str(d.category))) {
    add(`category must be one of: ${Object.keys(CATEGORIES[p.stream]).join(", ")}`);
  }
  const tags = Array.isArray(d.tags) ? d.tags : [];
  if (tags.length < 1 || tags.length > 6 || !tags.every((t) => typeof t === "string" && SLUG.test(t))) {
    add("tags: 1–6 lowercase-dashed tags are required");
  }
  const related = Array.isArray(d.related) ? d.related : [];
  if (related.length < 1 || !related.every((r) => typeof r === "string")) add("related: list at least one related post slug");

  const answer = (d.answer ?? {}) as Record<string, unknown>;
  if (!str(answer.question)) add("answer.question is required (the question this post answers)");
  const answerText = str(answer.text);
  if (!answerText) add("answer.text is required (the answer box)");
  else if (words(answerText) > 80) add(`answer.text should be a direct answer of at most 80 words (now ${words(answerText)})`);

  const tldr = Array.isArray(d.tldr) ? d.tldr : [];
  if (tldr.length < 2 || tldr.length > 5 || !tldr.every((t) => typeof t === "string" && t.trim())) {
    add("tldr: 2–5 short bullet points are required");
  }

  const mistake = (d.mistake ?? {}) as Record<string, unknown>;
  if (!str(mistake.title) || !str(mistake.body)) add("mistake.title and mistake.body are required (the common-mistake callout)");
  const callouts = (prose(p.body).match(/<CommonMistake\s*\/>/g) ?? []).length;
  if (callouts !== 1) add(`place <CommonMistake /> exactly once in the body, where it's most useful (found ${callouts})`);

  if (!DATE.test(str(d.published))) add("published date is required (YYYY-MM-DD)");
  if (d.updated !== undefined && !DATE.test(str(d.updated))) add("updated must be YYYY-MM-DD");
  if (d.draft !== undefined && typeof d.draft !== "boolean") add("draft must be true or false");

  if (d.next !== undefined) {
    const next = d.next as Record<string, unknown>;
    if (!PRODUCT_PATHS.some((pp) => str(next.href).startsWith(pp))) add(`next.href must be a product page: ${PRODUCT_PATHS.join(", ")}`);
  }

  if (/^#\s/m.test(prose(p.body))) add("don't use a # heading in the body; the title is the page's only top heading");
  if (extractHeadings(p.body).filter((h) => h.depth === 2).length < 2) add("use at least two ## sections (they make the table of contents)");

  const mentions = BRAND_NAMES.filter((b) => (title + description + p.body).toLowerCase().includes(b.toLowerCase()));
  if (mentions.length) add(`don't name a brand (${mentions.join(", ")}); write "we" so the post works on every brand`);

  const links = extractLinks(p.body);
  if (!links.some((l) => PRODUCT_PATHS.some((pp) => l === pp || l.startsWith(`${pp}`)))) {
    add(`link to at least one product page in the text: ${PRODUCT_PATHS.join(", ")}`);
  }
  return e;
}

/** Checks that need every post: unique slugs, links and related posts that exist. */
export function checkCollection(posts: RawPost[]): string[] {
  const e: string[] = [];
  const bySlug = new Map<string, RawPost>();
  for (const p of posts) {
    if (bySlug.has(p.slug)) e.push(`${p.stream}/${p.slug}: another post already uses this slug`);
    bySlug.set(p.slug, p);
  }
  const isDraft = (p: RawPost) => p.data.draft === true;

  for (const p of posts) {
    const where = `${p.stream}/${p.slug}`;
    const postLinks = new Set(
      extractLinks(p.body)
        .filter((l) => l.startsWith("/blog/"))
        .map((l) => l.split("?")[0].split("/").filter(Boolean))
        // /blog/<stream>/<slug> is a post; /blog/<stream> is just an index.
        .filter((parts) => parts.length >= 3),
    );
    const linked = new Set<string>();
    for (const parts of postLinks) {
      const [, stream, slug] = parts;
      const target = slug ? bySlug.get(slug) : undefined;
      if (!target || target.stream !== stream) {
        e.push(`${where}: links to /blog/${parts.slice(1).join("/")}, which doesn't exist`);
        continue;
      }
      if (target.slug === p.slug) continue;
      if (!isDraft(p) && isDraft(target)) e.push(`${where}: is published but links to the draft ${target.slug}`);
      linked.add(target.slug);
    }
    if (linked.size < 2) e.push(`${where}: link to at least two other posts in the text (found ${linked.size})`);

    for (const r of (Array.isArray(p.data.related) ? p.data.related : []) as string[]) {
      if (r === p.slug) e.push(`${where}: related can't include the post itself`);
      else if (!bySlug.has(r)) e.push(`${where}: related post "${r}" doesn't exist`);
    }
  }
  return e;
}

export function validatePosts(posts: RawPost[]): string[] {
  return [...posts.flatMap(checkPost), ...checkCollection(posts)];
}

export function toPost(p: RawPost): Post {
  const d = p.data as unknown as Frontmatter;
  return {
    ...d,
    title: d.title.trim(),
    stream: p.stream,
    slug: p.slug,
    href: `/blog/${p.stream}/${p.slug}`,
    body: p.body,
    draft: d.draft === true,
    readingMinutes: Math.max(1, Math.round(words(prose(p.body)) / 200)),
    headings: extractHeadings(p.body),
  };
}

/**
 * Related posts, best first: listed in `related` scores highest, then the
 * same category, then each shared tag. Never drafts unless `post` is one.
 */
export function relatedPosts(post: Post, all: Post[], limit = 3): Post[] {
  return all
    .filter((p) => p.slug !== post.slug && (post.draft || !p.draft))
    .map((p) => ({
      p,
      score:
        (post.related.includes(p.slug) ? 10 : 0) +
        (p.category === post.category && p.stream === post.stream ? 3 : 0) +
        p.tags.filter((t) => post.tags.includes(t)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.title.localeCompare(b.p.title))
    .slice(0, limit)
    .map((x) => x.p);
}

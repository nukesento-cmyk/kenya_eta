import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { STREAMS, toPost, validatePosts, type Post, type RawPost, type Stream } from "./schema";

/** Where posts live: apps/web/content/blog/{traveler,business}/*.mdx */
export const CONTENT_DIR = join(process.cwd(), "content", "blog");

export class BlogValidationError extends Error {
  constructor(public problems: string[]) {
    super(`The blog has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  }
}

export function readRawPosts(dir = CONTENT_DIR): RawPost[] {
  const out: RawPost[] = [];
  for (const stream of STREAMS) {
    let files: string[] = [];
    try {
      files = readdirSync(join(dir, stream)).filter((f) => f.endsWith(".mdx"));
    } catch {
      continue; // no posts in this stream yet
    }
    for (const file of files) {
      const source = readFileSync(join(dir, stream, file), "utf8");
      const { data, content } = matter(source);
      // YAML turns dates into Date objects; the rules work with YYYY-MM-DD.
      for (const k of ["published", "updated"]) {
        if (data[k] instanceof Date) data[k] = (data[k] as Date).toISOString().slice(0, 10);
      }
      out.push({ stream, slug: file.replace(/\.mdx$/, ""), file: `${stream}/${file}`, data, body: content });
    }
  }
  return out;
}

/** Problems with the current posts, without throwing (for the staff Blog page). */
export function blogProblems(): string[] {
  return validatePosts(readRawPosts());
}

let cache: Post[] | null = null;

/**
 * Every post, validated. Any problem stops the build (and shows in
 * development), so a post can't go live without its answer box, callout,
 * category, tags and links.
 */
export function allPosts(): Post[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const raw = readRawPosts();
  const problems = validatePosts(raw);
  if (problems.length) throw new BlogValidationError(problems);
  cache = raw.map(toPost).sort((a, b) => a.title.localeCompare(b.title));
  return cache;
}

export function publishedPosts(): Post[] {
  return allPosts().filter((p) => !p.draft);
}

export function findPost(stream: string, slug: string): Post | undefined {
  return allPosts().find((p) => p.stream === (stream as Stream) && p.slug === slug);
}

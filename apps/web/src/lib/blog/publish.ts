/**
 * Publishing and unpublishing posts: the pure part (no file system, no
 * GitHub), so it's unit-tested. A post is published when its file says
 * `draft: false`; publishing changes that line and nothing else in the body.
 */
import { extractLinks, validatePosts, type RawPost } from "./schema";

export class PublishError extends Error {
  constructor(
    message: string,
    public problems: string[] = [],
  ) {
    super(message);
  }
}

const key = (p: { stream: string; slug: string }) => `${p.stream}/${p.slug}`;

/**
 * Sets `draft:` (and optionally `published:`) in a post file's frontmatter,
 * leaving every other line exactly as it was.
 */
export function setFrontmatter(source: string, changes: { draft: boolean; published?: string }): string {
  const nl = source.includes("\r\n") ? "\r\n" : "\n";
  const m = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(source);
  if (!m) throw new PublishError("The post file has no frontmatter (the block between --- lines at the top).");
  let fm = m[1];

  const set = (field: string, value: string) => {
    const line = new RegExp(`^${field}:.*$`, "m");
    fm = line.test(fm) ? fm.replace(line, `${field}: ${value}`) : `${fm}${nl}${field}: ${value}`;
  };
  set("draft", String(changes.draft));
  if (changes.published) set("published", changes.published);

  return `---${nl}${fm}${nl}---${m[2]}${source.slice(m[0].length)}`;
}

/** The posts as they'd be after the change: `keys` set to draft or not. */
export function withDraft(posts: RawPost[], keys: string[], draft: boolean, today: string): RawPost[] {
  const chosen = new Set(keys);
  return posts.map((p) => {
    if (!chosen.has(key(p))) return p;
    const data: Record<string, unknown> = { ...p.data, draft };
    // First time live: the publish date becomes the day it went live.
    if (!draft && p.data.draft === true) data.published = today;
    return { ...p, data };
  });
}

/** Every problem the site would have after the change. Any problem stops the build, so it blocks the change. */
export function changeProblems(posts: RawPost[], keys: string[], draft: boolean, today: string): string[] {
  const unknown = keys.filter((k) => !posts.some((p) => key(p) === k));
  if (unknown.length) return unknown.map((k) => `${k}: no such post`);
  return validatePosts(withDraft(posts, keys, draft, today), today);
}

/** Draft posts this one links to in its text, and the drafts those link to, and so on. */
export function draftsLinkedFrom(posts: RawPost[], start: string): string[] {
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    const next = queue.shift();
    const p = posts.find((x) => key(x) === next);
    if (!p) continue;
    for (const link of extractLinks(p.body)) {
      const [, , stream, slug] = link.split("?")[0].split("#")[0].split("/");
      const target = slug ? bySlug.get(slug) : undefined;
      if (!target || target.stream !== stream || target.data.draft !== true) continue;
      const k = key(target);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(k);
      }
    }
  }
  seen.delete(start);
  return [...seen].sort();
}

export type Readiness = {
  /** stream/slug */
  key: string;
  /** Drafts it links to, which have to go live with it. */
  together: string[];
  /** What would stop the build if it (and `together`) were published today. */
  problems: string[];
};

/** For each draft: can it be published, and what has to be published with it? */
export function draftReadiness(posts: RawPost[], today: string): Readiness[] {
  return posts
    .filter((p) => p.data.draft === true)
    .map((p) => {
      const together = draftsLinkedFrom(posts, key(p));
      return { key: key(p), together, problems: changeProblems(posts, [key(p), ...together], false, today) };
    });
}

/** Published posts that link to this one; unpublishing it would break them. */
export function publishedLinkingTo(posts: RawPost[], target: string): string[] {
  const [stream, slug] = target.split("/");
  return posts
    .filter((p) => p.data.draft !== true && key(p) !== target)
    .filter((p) => extractLinks(p.body).some((l) => l.split("?")[0].split("#")[0] === `/blog/${stream}/${slug}`))
    .map(key)
    .sort();
}

import { after } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditLogs, blogAssignments, profiles, staffMembers } from "@etahelp/db";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { readRawPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAMS, slugify, type Stream } from "@/lib/blog/schema";
import { starterMdx } from "@/lib/blog/starter";
import { openPostPullRequest } from "@/lib/blog/github";
import { enqueueEmail, sendOutboxEmail } from "@/features/notifications/outbox";

export class AssignmentError extends Error {}

export type AssignmentStatus = "not_started" | "pull_request" | "draft" | "published";
export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  not_started: "Not started",
  pull_request: "Pull request open",
  draft: "Draft in progress",
  published: "Published",
};

/** People who can be given a post: writers and admins. */
export async function listBlogAuthors() {
  return db
    .select({ userId: staffMembers.userId, role: staffMembers.role, email: profiles.email, fullName: profiles.fullName })
    .from(staffMembers)
    .innerJoin(profiles, eq(staffMembers.userId, profiles.id))
    .where(inArray(staffMembers.role, ["writer", "admin"]))
    .orderBy(asc(profiles.email));
}

const assignee = alias(profiles, "assignee");

/** Assignments with their live status, read from the post files. */
export async function listAssignments(opts: { onlyFor?: string } = {}) {
  const rows = await db
    .select({
      id: blogAssignments.id,
      stream: blogAssignments.stream,
      category: blogAssignments.category,
      slug: blogAssignments.slug,
      title: blogAssignments.title,
      question: blogAssignments.question,
      brief: blogAssignments.brief,
      dueOn: blogAssignments.dueOn,
      assigneeUserId: blogAssignments.assigneeUserId,
      assigneeEmail: assignee.email,
      assigneeName: assignee.fullName,
      pullRequestUrl: blogAssignments.pullRequestUrl,
      createdAt: blogAssignments.createdAt,
    })
    .from(blogAssignments)
    .leftJoin(assignee, eq(blogAssignments.assigneeUserId, assignee.id))
    .where(opts.onlyFor ? eq(blogAssignments.assigneeUserId, opts.onlyFor) : undefined)
    .orderBy(desc(blogAssignments.createdAt));

  const files = new Map(readRawPosts().map((p) => [p.slug, p.data.draft === true ? "draft" : "published"] as const));
  return rows.map((r) => {
    const file = files.get(r.slug);
    const status: AssignmentStatus = file ?? (r.pullRequestUrl ? "pull_request" : "not_started");
    return { ...r, status };
  });
}

export async function getAssignment(id: string) {
  const [row] = await db.select().from(blogAssignments).where(eq(blogAssignments.id, id)).limit(1);
  return row ?? null;
}

export function starterFor(a: { stream: string; category: string; title: string; question: string; brief: string | null }) {
  return starterMdx({
    stream: a.stream as Stream,
    category: a.category,
    title: a.title,
    question: a.question,
    brief: a.brief,
    today: new Date().toISOString().slice(0, 10),
  });
}

export function postPath(a: { stream: string; slug: string }) {
  return `apps/web/content/blog/${a.stream}/${a.slug}.mdx`;
}

/** Creates an assignment and emails the writer (unless they assigned it to themselves). */
export async function createAssignment(
  actorUserId: string,
  input: { section: string; title: string; question: string; assigneeUserId: string; dueOn: string; brief: string },
) {
  const [stream, category] = input.section.split(":") as [Stream, string];
  if (!(STREAMS as readonly string[]).includes(stream) || !Object.hasOwn(CATEGORIES[stream] ?? {}, category)) {
    throw new AssignmentError("Choose a section for the post.");
  }
  const title = input.title.trim();
  const question = input.question.trim();
  if (title.length < 10 || title.length > 90) throw new AssignmentError("The title must be 10–90 characters.");
  if (question.length < 8 || question.length > 200) throw new AssignmentError("Write the question the post answers (8–200 characters).");
  if (input.dueOn && !/^\d{4}-\d{2}-\d{2}$/.test(input.dueOn)) throw new AssignmentError("Use a valid due date.");

  const authors = await listBlogAuthors();
  const author = authors.find((a) => a.userId === input.assigneeUserId);
  if (!author) throw new AssignmentError("Choose a writer (only writers and admins can be given posts).");

  const slug = slugify(title).slice(0, 80);
  if (readRawPosts().some((p) => p.slug === slug)) throw new AssignmentError(`A post called "${slug}" already exists. Change the title.`);
  const [clash] = await db.select({ id: blogAssignments.id }).from(blogAssignments).where(eq(blogAssignments.slug, slug)).limit(1);
  if (clash) throw new AssignmentError("A post with this title is already assigned.");

  const brief = input.brief.trim().slice(0, 2000) || null;
  const [row] = await db.transaction(async (tx) => {
    const created = await tx
      .insert(blogAssignments)
      .values({
        stream,
        category,
        slug,
        title,
        question,
        brief,
        dueOn: input.dueOn || null,
        assigneeUserId: author.userId,
        createdByUserId: actorUserId,
      })
      .returning({ id: blogAssignments.id });
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "blog.assigned",
      targetType: "profile",
      targetId: author.userId,
      metadata: { slug, title, stream, category },
    });
    return created;
  });

  if (author.userId !== actorUserId) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const brand = getActiveBrand().config.displayName;
    const text = [
      `You've been asked to write a blog post for ${brand}.`,
      "",
      `Title: ${title}`,
      `Question it answers: ${question}`,
      input.dueOn ? `Due: ${input.dueOn}` : null,
      brief ? `\nBrief:\n${brief}` : null,
      "",
      `Start here: ${site}/admin/blog`,
    ]
      .filter((l) => l !== null)
      .join("\n");
    const id = await enqueueEmail({ to: author.email, subject: `New blog post for you: ${title}`, text }, { kind: "blog_assigned" });
    after(async () => {
      try {
        await sendOutboxEmail(id);
      } catch (err) {
        console.error("[blog] assignment email failed:", err instanceof Error ? err.message : err);
      }
    });
  }
  return row.id;
}

export async function removeAssignment(actorUserId: string, id: string) {
  const a = await getAssignment(id);
  if (!a) return;
  await db.transaction(async (tx) => {
    await tx.delete(blogAssignments).where(eq(blogAssignments.id, id));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "blog.unassigned",
      targetType: "profile",
      targetId: a.assigneeUserId,
      metadata: { slug: a.slug, title: a.title },
    });
  });
}

/** Opens a pull request with the starting file and remembers its address. */
export async function startPullRequest(actorUserId: string, id: string) {
  const a = await getAssignment(id);
  if (!a) throw new AssignmentError("That assignment no longer exists.");
  if (a.pullRequestUrl) return a.pullRequestUrl;
  const url = await openPostPullRequest({
    slug: a.slug,
    path: postPath(a),
    content: starterFor(a),
    title: a.title,
    body: [
      `Answers: **${a.question}**`,
      a.brief ? `\nBrief: ${a.brief}` : "",
      "\nThe file starts with TODOs, so the blog's checks fail until it's written. Fill it in, check it with `pnpm --filter web test`, then ask an admin to review. An admin sets `draft: false` when it's ready to publish.",
      "\nGuide: docs/blog-writing.md",
    ].join("\n"),
  });
  await db.transaction(async (tx) => {
    await tx.update(blogAssignments).set({ pullRequestUrl: url }).where(eq(blogAssignments.id, id));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "blog.pull_request_opened",
      targetType: "profile",
      targetId: a.assigneeUserId,
      metadata: { slug: a.slug, url },
    });
  });
  return url;
}

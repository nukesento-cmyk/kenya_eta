# Writing for the blog

The blog is answer-first reference content: each post answers one question a
traveler or a business actually asks, then explains. Posts are MDX files in
the repository. There is no CMS, no database, no comments, no author pages,
no newsletter and no search.

## Who can write

GitHub's "required review" rules (CODEOWNERS, branch protection) need a paid
plan for private repositories, so on the free plan the rule is enforced by
**who can push**, not by a setting:

1. **Admins** have write access to the repository. Only they merge to `main`,
   and an admin publishes a post from the staff Blog page (or by merging
   `draft: false`).
2. **Writers don't get write access.** Put the repository in a free GitHub
   **organisation**, give writers the **Read** role, and allow forking of
   private repositories (Organisation settings → Member privileges). Writers
   fork the repository, write on a branch of their fork, and open a pull
   request. They can't merge it themselves.
   (On a personal account every collaborator can push, so use an
   organisation as soon as anyone other than admins writes.)
3. In the app, an admin gives the writer the **Writer** role on **Staff**.
   Writers can preview drafts on the site and see the blog's checks on
   **Staff → Blog**, and nothing else (no cases, travelers or payments).
4. Every pull request runs CI (`.github/workflows/ci.yml`): the unit tests,
   which include the blog's checks, and a full build. Don't merge a red one.

## Adding and assigning posts

Admins add posts on **Staff → Blog**: a title, the question it answers, its
section, a writer (any writer or admin, including yourself), an optional due
date and a brief. The writer is emailed and sees the post under **Your
assignments**, with its status: Not started → Pull request open → Draft in
progress → Published (worked out from the files, so it's always current).

To start writing, the writer either:
- clicks **Start in GitHub**, which opens a pull request with the post's
  starting file (needs `BLOG_GITHUB_TOKEN` and `BLOG_GITHUB_REPO`, below), or
- downloads the **Starting file** and adds it on a new branch.

The starting file has every required field filled with TODOs, so the checks
fail until the post is actually written; it can't be published half-done.

**GitHub set-up (optional):** create a fine-grained personal access token for
this repository only, with **Contents** and **Pull requests** set to "Read and
write", and set in the app's environment:

```
BLOG_GITHUB_TOKEN=github_pat_…
BLOG_GITHUB_REPO=your-org/kenya_eta
BLOG_GITHUB_BASE=main        # optional
```

Pull requests opened this way come from that token's account; an admin still
reviews and merges them.

## Where posts live

```
apps/web/content/blog/
  traveler/   for people applying for themselves or their family
  business/   for agencies, schools, recruiters, companies, event organisers
```

The file name is the URL: `traveler/passport-validity-for-kenya.mdx` is
`/blog/traveler/passport-validity-for-kenya`. Use lowercase words and dashes.

## Frontmatter (all required unless marked optional)

```yaml
---
title: "Kenya eTA for transit: when you need one"   # 10–60 characters (the search-result title)
description: "Shown by search engines. 50–160 characters."
category: getting-started          # see the list below
tags: [passport, validity]         # 1–6, lowercase-with-dashes
related: [documents-for-a-kenya-eta]   # slugs of related posts (at least one)
answer:
  question: "How long must my passport be valid to visit Kenya?"
  text: "At most 60 words. The FIRST sentence answers the question, using its key words: it's what answer engines quote."
tldr:                               # 2–5 short points
  - "Valid for at least six months after you arrive."
  - "At least one blank page."
mistake:                            # the one common-mistake callout
  title: "Judging by the length of the layover"
  body: "What goes wrong, and how to avoid it. At most 40 words."
sources:                            # at least one; official sources first
  - title: "Kenya eTA official portal: how to apply"
    url: "https://extern.api.etakenya.go.ke/how-to-apply"
published: 2026-10-30
updated: 2026-11-15                 # optional
draft: true                         # optional; true until an admin publishes it
next:                               # optional: override the "What to do next" card
  href: /pricing
  label: "See our prices"
---
```

**Categories**
- Traveler: `getting-started`, `applying`, `documents`, `purpose-of-travel`, `troubleshooting`, `logistics`
- Business: `group-travel`, `managing-travelers`, `working-with-us`

## The body

- Start with `##` sections (at least two); they become the table of contents.
  Don't use a single `#`: the title is the page's heading.
- Place `<CommonMistake />` exactly once, where the mistake is most likely to
  happen. Its words come from `mistake` in the frontmatter.
- **Link in the text, not at the end.** Every post links to at least **two
  other posts** (`/blog/<stream>/<slug>`) and at least **one product page**:
  `/how-it-works`, `/pricing`, `/cases/new` or `/business-demo`.
- **Never name the brand.** Write "we" and "our service". The same post is
  shown on every brand; only colours, logo and the closing card change.
- **Agree with the official portal.** It is the official source, and we never
  suggest otherwise. Fill the gaps it leaves: how to avoid refusal, fix
  mistakes, and prepare documents that pass. The closing card offers a
  checklist and review, never "pay us to apply".
- **Every claim must be checkable** against a source listed in `sources`
  (official ones first). If no official source says it, say so, or leave it out.
  Never invent statistics ("the most common cause…") or timings.
- Never write "guaranteed approval", "best service" or "apply for you": the
  build rejects them.
- Only write what's true today. Government rules, fees and processing times
  belong to the Government of Kenya: say "currently", and point readers to the
  official portal for anything that can change.

## Checks

The site **won't build** if a post breaks a rule, and **Staff → Blog** lists
every problem. Check before you open a pull request:

```bash
pnpm --filter web test
```

## Publishing

1. Write with `draft: true`. Preview at `/blog/<stream>/<slug>` while signed in
   as a writer or admin.
2. Open a pull request. An admin reviews the facts and the tone, and merges it
   (still as a draft).
3. An admin publishes it from **Staff area → Blog → All posts**: tick the post
   (or use **Publish all drafts**), confirm the sources were checked today, and
   press **Publish**. Only admins can publish or unpublish.

What Publish does:

- It sets `draft: false` and, the first time, `published:` to today. Nothing
  else in the file changes. Each change is in the audit log (Blog).
- A live post can't link to a draft, so publishing a post also publishes the
  drafts it links to (and the drafts those link to). The list shows which ones
  go with each post, and the confirmation names everything published.
- It refuses anything else that would stop the site building.
- **With GitHub set up** (`BLOG_GITHUB_*`), it commits to the base branch in
  one commit, and the post goes live, in the sitemap and in `/llms.txt`, when
  the site redeploys. If the base branch only accepts pull requests (branch
  protection), the commit is refused; set `draft: false` in a pull request
  instead, or let the token's owner bypass the rule.
- **On a computer running `pnpm dev`** without GitHub set up, it edits the
  files there. Commit and push them to publish on the live site.
- **On the live site without GitHub set up**, the buttons aren't shown: set
  `draft: false` in the file and merge.

**Unpublish** takes a post back to draft. It's refused while live posts link
to it; unpublish those too, or remove the links first.

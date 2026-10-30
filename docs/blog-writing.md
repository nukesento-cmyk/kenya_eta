# Writing for the blog

The blog is answer-first reference content: each post answers one question a
traveler or a business actually asks, then explains. Posts are MDX files in
the repository. There is no CMS, no database, no comments, no author pages,
no newsletter and no search.

## Who can write

1. An admin gives the writer the **Writer** role on **Staff** in the staff
   area. Writers can preview drafts on the site and see the blog's checks on
   **Staff → Blog**, and nothing else (no cases, travelers or payments).
2. An admin also gives them access to the GitHub repository.
3. Writers propose posts as **pull requests**. `.github/CODEOWNERS` makes an
   admin's approval required for anything in `apps/web/content/blog/` (turn
   on "Require review from Code Owners" for `main` in GitHub's branch rules).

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
title: "How long must my passport be valid for a Kenya eTA?"   # 10–90 characters
description: "Shown by search engines. 50–160 characters."
category: before-you-travel        # see the list below
tags: [passport, validity]         # 1–6, lowercase-with-dashes
related: [documents-for-a-kenya-eta]   # slugs of related posts (at least one)
answer:
  question: "How long must my passport be valid to visit Kenya?"
  text: "The direct answer, at most 80 words. It's the first thing readers see, and what answer engines quote."
tldr:                               # 2–5 short points
  - "Valid for at least six months after you arrive."
  - "At least one blank page."
mistake:                            # the one common-mistake callout
  title: "Counting six months from the day you apply"
  body: "What goes wrong, and how to avoid it."
published: 2026-10-30
updated: 2026-11-15                 # optional
draft: true                         # optional; true until an admin publishes it
next:                               # optional: override the "What to do next" card
  href: /pricing
  label: "See our prices"
---
```

**Categories**
- Traveler: `documents`, `applying`, `fees`, `before-you-travel`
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
2. Open a pull request. An admin reviews the facts and the tone.
3. The admin sets `draft: false` (and links any published posts to it) and
   merges. The post goes live, in the sitemap and in `/llms.txt`, on the next
   deploy.

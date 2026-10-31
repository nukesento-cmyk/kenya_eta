import type { Stream } from "./schema";

/**
 * A new post's starting file: every required field present, with TODO
 * placeholders. It deliberately fails the blog's checks until the writer has
 * filled it in, so an unfinished post can't be merged and published.
 * Pure, so it's unit-tested.
 */
export function starterMdx(input: {
  stream: Stream;
  category: string;
  title: string;
  question: string;
  today: string; // YYYY-MM-DD
  brief?: string | null;
}) {
  // JSON strings are valid YAML double-quoted strings: quotes and colons are safe.
  const q = (s: string) => JSON.stringify(s);
  const otherStream = input.stream === "traveler" ? "traveler/documents-for-a-kenya-eta" : "business/etas-for-a-group-of-travelers";
  const product = input.stream === "traveler" ? "/how-it-works" : "/business-demo";
  return `---
title: ${q(input.title)}
description: "TODO: one or two sentences for search results (50–160 characters)."
category: ${input.category}
tags: [TODO]
related: []
answer:
  question: ${q(input.question)}
  text: "TODO: the direct answer, at most 60 words. Its first sentence answers the question."
tldr:
  - "TODO: first key point."
  - "TODO: second key point."
mistake:
  title: "TODO: the most common mistake"
  body: "TODO: what goes wrong, and how to avoid it (at most 40 words)."
sources:
  - title: "Kenya eTA official portal"
    url: "https://www.etakenya.go.ke"
published: ${input.today}
draft: true
---
${input.brief ? `\n{/* Brief from the editor: ${input.brief.replace(/\*\//g, "* /").replace(/\n+/g, " ")} */}\n` : ""}
## TODO: first section

TODO. Link to at least two other posts where they help the reader, for example [a related guide](/blog/${otherStream}), and to one product page, for example [this page](${product}).

<CommonMistake />

## TODO: second section

TODO.
`;
}

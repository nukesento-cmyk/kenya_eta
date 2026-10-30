import type { Stream } from "./schema";

export type Cta = { title: string; body: string; href: string; label: string };

/**
 * "What to do next" cards: the only words in a post that change per brand
 * (besides colours and logo). Add a brand here to give it its own voice.
 */
const BRAND_CTAS: Record<string, Partial<Record<Stream, Partial<Cta>>>> = {
  etahelp: {
    traveler: {
      title: "Prepare your eTA with a checklist built for your trip",
      body: "Answer a few questions and upload your documents. We check everything before you submit on the official portal.",
      label: "Start my application",
    },
    business: {
      title: "Bring every traveler into one place",
      body: "Business accounts are in early access. Tell us about your organisation and we'll arrange a demo.",
      label: "Request a business demo",
    },
  },
  kenyaeta: {
    traveler: {
      title: "Get your Kenya eTA application right first time",
      body: "A guided checklist, document checks and help from real people, then you submit on the official portal.",
      label: "Start now",
    },
    business: {
      title: "Handling eTAs for a team or a group?",
      body: "We're opening business accounts to a first group of partners. Ask us for a demo.",
      label: "Ask for a demo",
    },
  },
};

const DEFAULTS: Record<Stream, Cta> = {
  traveler: {
    title: "Ready to prepare your application?",
    body: "Answer a few questions and upload your documents. We check everything before you submit on the official portal.",
    href: "/cases/new",
    label: "Start my application",
  },
  business: {
    title: "Managing eTAs for others?",
    body: "Business accounts are in early access. Tell us about your organisation and we'll arrange a demo.",
    href: "/business-demo",
    label: "Request a business demo",
  },
};

export function ctaFor(brandSlug: string, stream: Stream, override?: Partial<Cta>): Cta {
  return { ...DEFAULTS[stream], ...BRAND_CTAS[brandSlug]?.[stream], ...override };
}

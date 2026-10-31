/**
 * The public site's menus: the header dropdowns (desktop) and the drawer
 * (phones and tablets) both read this, so they always match.
 */
export type NavItem = { href: string; label: string; description: string };
export type NavGroup = { id: string; label: string; items: NavItem[] };

export const NAV_LEFT: NavGroup[] = [
  {
    id: "how-it-works",
    label: "How it works",
    items: [
      { href: "/how-it-works#process", label: "Kenya eTA process", description: "Where we help, and what the Government does" },
      { href: "/how-it-works#documents", label: "Required documents", description: "What to have ready before you start" },
      { href: "/how-it-works#stages", label: "Application stages", description: "Every step of your case, explained" },
      { href: "/how-it-works#timelines", label: "Processing timelines", description: "How long each part takes, and who sets it" },
    ],
  },
  {
    id: "pricing",
    label: "Pricing",
    items: [
      { href: "/pricing#individual", label: "Individual applications", description: "One traveler, one case, one clear fee" },
      { href: "/pricing#family", label: "Family applications", description: "Travelling together, including children" },
      { href: "/pricing#business", label: "Business & bulk applications", description: "For companies, agents and tour operators" },
      { href: "/pricing#fees", label: "Service fee explained", description: "What you pay us, and what you pay the Government" },
    ],
  },
];

export const NAV_RIGHT: NavGroup[] = [
  {
    id: "help",
    label: "Help",
    items: [
      { href: "/faq", label: "FAQs", description: "Quick answers to common questions" },
      { href: "/help", label: "Help Centre", description: "Policies, help and official resources" },
      { href: "/contact", label: "Contact support", description: "Write to our team; we reply by email" },
      { href: "/help#assistance", label: "Application assistance", description: "Getting help with a case you've started" },
    ],
  },
  {
    id: "about",
    label: "About",
    items: [
      { href: "/about", label: "About eTAhelp", description: "Who we are, and what we're not" },
      { href: "/about#approach", label: "Our approach", description: "Accuracy, privacy and honesty, in that order" },
      { href: "/about#partnerships", label: "Business partnerships", description: "Working with travel and corporate teams" },
      { href: "/contact", label: "Contact us", description: "Questions about us or our service" },
    ],
  },
];

/** Single links (no dropdown), shown after the left-hand menus. */
export const NAV_LINKS: { href: string; label: string }[] = [{ href: "/blog", label: "Blog" }];

export const NAV_GROUPS = [...NAV_LEFT, ...NAV_RIGHT];

/** True when you're on one of the group's pages (ignoring #sections). */
export function groupIsCurrent(group: NavGroup, pathname: string) {
  return group.items.some((i) => i.href.split("#")[0] === pathname);
}

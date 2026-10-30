import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { SOCIAL_ENTRIES } from "@/lib/social-icons";
import { getSocialLinks } from "@/lib/social-links";
import { getEmailSettings } from "@/features/settings/emails";

const DEFAULT_OFFICIAL_PORTAL = "https://www.etakenya.go.ke";

/** Footer link groups — Support / Legal / Resources. */
const LINK_GROUPS: { heading: string; links: { href: string; label: string }[] }[] = [
  {
    heading: "Support",
    links: [
      { href: "/help", label: "Help" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: "/refunds", label: "Refunds" },
      { href: "/cookies", label: "Cookies" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { href: "/blog", label: "Guides" },
      { href: "/resources", label: "Official Resources" },
    ],
  },
];

const TRUST_SIGNALS = [
  "Secure payments",
  "Privacy-first",
  "Human support",
  "Transparent refunds",
];

export async function SharedAppFooter() {
  const { config } = getActiveBrand();
  // Every detail is optional except the email: anything not set in the brand
  // settings (packages/brand/src/seeds) is simply left out.
  const contact = {
    email: (await getEmailSettings()).support_email,
    phone: config.supportPhone,
    hours: config.supportHours,
    address: config.companyAddress,
  };
  // From .env (NEXT_PUBLIC_SOCIAL_*), else the brand settings.
  const socials = getSocialLinks(config.socials);
  const activeSocials = SOCIAL_ENTRIES.filter((s) => socials[s.key]);
  const officialPortalUrl = config.officialPortalUrl ?? DEFAULT_OFFICIAL_PORTAL;

  // JSON-LD Organization — includes sameAs so search engines tie these
  // profiles to the brand. Emitted inline; safe with strict CSP as data, not script.
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: config.legalEntity,
    url: process.env.NEXT_PUBLIC_SITE_URL,
    sameAs: activeSocials.map((s) => socials[s.key]).filter(Boolean),
    contactPoint: {
      "@type": "ContactPoint",
      email: contact.email,
      ...(contact.phone ? { telephone: contact.phone } : {}),
      contactType: "customer support",
    },
  };

  return (
    <footer className="border-t border-[var(--app-line)] bg-[var(--color-bg)] print:hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
      />

      <div className="mx-auto max-w-6xl px-4 py-10 text-sm sm:px-8">
        {/* Trust strip */}
        <ul className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[var(--color-muted-fg)]">
          {TRUST_SIGNALS.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
              {t}
            </li>
          ))}
        </ul>

        {/* Main grid: link groups + contact + socials */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
          {LINK_GROUPS.map((group) => (
            <nav key={group.heading} aria-label={group.heading}>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-fg)]">
                {group.heading}
              </h2>
              <ul className="space-y-2 text-[var(--color-muted-fg)]">
                {group.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="transition-colors hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] rounded"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Contact block */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-fg)]">
              Contact
            </h2>
            <ul className="space-y-2 text-[var(--color-muted-fg)]">
              <li>
                <a
                  href={`mailto:${contact.email}`}
                  className="transition-colors hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] rounded"
                >
                  {contact.email}
                </a>
              </li>
              {contact.phone && (
              <li>
                <a
                  href={`tel:${contact.phone.replace(/\s+/g, "")}`}
                  className="transition-colors hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] rounded"
                >
                  {contact.phone}
                </a>
              </li>
              )}
              {contact.hours && <li>{contact.hours}</li>}
              {contact.address && <li>{contact.address}</li>}
            </ul>
          </div>

          {/* Socials */}
          {activeSocials.length > 0 && (
            <div className="col-span-2 sm:col-span-3 lg:col-span-1">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-fg)]">
                Follow
              </h2>
              <ul className="flex flex-wrap items-center gap-2">
                {activeSocials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={socials[s.key]}
                      target="_blank"
                      rel="noopener noreferrer me"
                      aria-label={s.label}
                      title={s.label}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-muted-fg)] transition-colors hover:bg-[var(--app-line)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
                    >
                      {s.icon}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Official portal CTA + status */}
        <div className="mt-10 flex flex-col gap-3 border-t border-[var(--app-line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={officialPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-[var(--app-line-strong)] px-3 py-1.5 text-xs font-medium text-[var(--color-fg)] transition-colors hover:bg-[var(--app-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
          >
            Official eTA portal
            <span aria-hidden="true">↗</span>
          </a>

          {config.statusPageUrl && (
            <a
              href={config.statusPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs text-[var(--color-muted-fg)] hover:text-[var(--color-fg)]"
            >
              System status
              <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>

        {/* Legal disclaimer */}
        <p className="mt-6 max-w-2xl text-xs leading-5 text-[var(--color-muted-fg)]">
          © {config.legalEntity.replace(/\.$/, "")}
          {config.companyRegistration ? ` · Reg. ${config.companyRegistration}` : ""}. A private
          assistance service, not the Government of Kenya. eTAs are issued only on the{" "}
          <a
            href={officialPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--app-line-strong)] underline-offset-2 hover:text-[var(--color-fg)]"
          >
            official portal
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
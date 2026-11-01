import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";

const RESOURCES = [
  {
    href: "https://www.etakenya.go.ke",
    name: "Kenya eTA official portal",
    note: "Where you submit your application and pay the government fee. Also where you check its status.",
  },
  {
    href: "https://immigration.go.ke",
    name: "Department of Immigration Services, Kenya",
    note: "Official immigration rules, visas and permits.",
  },
  {
    href: "https://www.mfa.go.ke",
    name: "Ministry of Foreign and Diaspora Affairs",
    note: "Kenyan embassies and missions abroad.",
  },
];


export const metadata: Metadata = {
  title: "Official resources",
  description:
    "Official Kenya government websites: the eTA portal (apply, pay the government fee, check status), immigration rules and Kenyan embassies. eTAhelp is a private service, not the government.",
  alternates: { canonical: "/resources" },
};

export default function ResourcesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Official resources</h1>
      <p className="mt-3 text-[var(--color-muted-fg)]">
        Government websites for Kenya entry. eTAhelp isn&apos;t affiliated with them; always check
        the official source for the latest rules and fees.
      </p>
      <ul className="mt-10 space-y-4">
        {RESOURCES.map((r) => (
          <li key={r.href}>
            <a
              href={r.href}
              target="_blank"
              rel="noreferrer"
              className="app-card flex items-start justify-between gap-6 p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span>
                <span className="block font-medium">{r.name}</span>
                <span className="mt-1 block text-sm text-[var(--color-muted-fg)]">{r.note}</span>
                <span className="mt-2 block text-xs text-[var(--color-primary)]">{r.href.replace("https://", "")}</span>
              </span>
              <ExternalLink aria-hidden="true" className="mt-1 size-4 shrink-0 text-[var(--color-muted-fg)]" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { getActiveBrand } from "@/lib/brand-resolver";

const FAQ = [
  {
    q: "Is eTAhelp the government?",
    a: "No. eTAhelp is a private service that helps you prepare a correct application. You always submit on the official Kenya eTA portal, where the Government of Kenya makes the decision.",
  },
  {
    q: "What does the service fee cover?",
    a: "Our help preparing and checking your application. The government eTA fee is separate and paid by card on the official portal.",
  },
  {
    q: "Can I stop and continue later?",
    a: "Yes. Every section is saved as you go. Open your case from My Cases to pick up where you left off.",
  },
  {
    q: "Which documents do I need?",
    a: "A clear scan of your passport photo page, a recent passport-style photo and your return or onward travel booking. Depending on your trip we may also ask for a hotel booking, an invitation letter or your host's ID.",
  },
  {
    q: "How long must my passport be valid?",
    a: "At least 6 months after the date you arrive in Kenya, with at least one blank page.",
  },
  {
    q: "Can I get a refund?",
    a: "See the refund section of our Terms. If we haven't started reviewing your case, ask us through your case's Messages.",
  },
];

export default function HelpPage() {
  const { config } = getActiveBrand();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Help</h1>
      <p className="mt-3 text-[var(--color-muted-fg)]">Answers to common questions.</p>

      <div className="mt-10 divide-y divide-[var(--app-line)] border-y border-[var(--app-line)]">
        {FAQ.map((f) => (
          <details key={f.q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <span aria-hidden="true" className="text-[var(--color-muted-fg)] transition-transform duration-300 group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-6 text-[var(--color-muted-fg)]">{f.a}</p>
          </details>
        ))}
      </div>

      <section id="contact" className="mt-14 scroll-mt-24">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">Contact</h2>
        <p className="mt-3 text-sm leading-6">
          About a case: open it and use <strong>Messages</strong> on its Overview, so we can see your
          details securely. Anything else: email{" "}
          <a href={`mailto:${config.supportEmail}`} className="text-[var(--color-primary)] underline">
            {config.supportEmail}
          </a>
          {config.supportPhone ? ` or call ${config.supportPhone}` : ""}.
        </p>
        <p className="mt-2 text-sm text-[var(--color-muted-fg)]">
          {config.legalEntity}, {config.companyAddress}. Please don&apos;t email passport scans; upload
          them in your case instead.
        </p>
      </section>
    </div>
  );
}

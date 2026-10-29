export default function HowItWorksPage() {
    const steps = [
      { n: "01", title: "Create an account", body: "Verify your email and set up your traveler profile." },
      { n: "02", title: "Prepare", body: "Answer conditional questions. The checklist adapts to your case." },
      { n: "03", title: "Upload documents", body: "Securely upload required files. We validate format and completeness." },
      { n: "04", title: "Review", body: "Automated checks run first. Optional human review is available." },
      { n: "05", title: "Pay for assistance", body: "Pay our service fee through a secure checkout." },
      { n: "06", title: "Submit officially", body: "You submit on the official Kenya eTA portal. We do not submit for you." },
      { n: "07", title: "Track and finish", body: "Track our service work and any correction requests until closure." },
    ];
  
    return (
      <section className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-semibold">How it works</h1>
        <p className="mt-2 text-[var(--color-muted-fg)]">
          One clear path from preparation to submission.
        </p>
        <ol className="mt-10 space-y-6">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-4">
              <span className="text-2xl font-semibold text-[var(--color-primary)]">
                {s.n}
              </span>
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-[var(--color-fg)]/70">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    );
  }
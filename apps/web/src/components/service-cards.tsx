import Link from "next/link";
import { Check } from "lucide-react";
import type { BrandConfig } from "@etahelp/validation";
import { SERVICES, servicePrice } from "@/lib/services";
import { Reveal } from "./home/reveal";

/**
 * The three services side by side, each with its price and a way to start.
 * "choose": every card starts that service (Pricing page).
 * "start": the home page's version, where Complex leads to a conversation.
 */
export function ServiceCards({
  config,
  ctas = "choose",
  animate = false,
}: {
  config: BrandConfig;
  ctas?: "choose" | "start";
  /** Fade the cards in, 60 ms apart, when scrolled into view. */
  animate?: boolean;
}) {
  return (
    <ul className="grid gap-6 lg:grid-cols-3">
      {SERVICES.map((s, i) => {
        const price = servicePrice(config, s.code);
        const featured = i === 1;
        const talk = ctas === "start" && s.code === "complex_coordination";
        const card = (
          <div
            className={`flex h-full flex-col rounded-2xl border bg-[var(--color-bg)] p-6 transition-[transform,box-shadow] duration-200 ease-out motion-safe:hover:-translate-y-1 ${
              featured ? "border-[var(--color-primary)] shadow-[0_20px_40px_-24px_rgb(15_23_42_/_0.35)]" : "border-[var(--app-line)]"
            }`}
          >
            {featured && (
              <span className="mb-4 self-start rounded-full bg-[var(--app-navy-tint)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
                Recommended
              </span>
            )}
            <h3 className="font-semibold">{s.name}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">{s.description}</p>
            <p className="mt-6 font-serif text-3xl font-semibold">
              {price ?? "Contact us"}
              {price && <span className="ml-1 font-sans text-sm font-normal text-[var(--color-muted-fg)]">per case</span>}
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm">
              {s.includes.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--app-green-ink)]" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href={talk ? "/contact" : `/cases/new?service=${s.code}`}
              className={`mt-8 ${featured ? "btn-primary hover:brightness-95" : "btn-secondary"}`}
            >
              {ctas === "start" ? (talk ? "Talk to us" : "Start application") : `Choose ${s.short}`}
            </Link>
          </div>
        );
        return (
          <li key={s.code}>
            {animate ? (
              <Reveal delay={i * 0.06} className="h-full">
                {card}
              </Reveal>
            ) : (
              card
            )}
          </li>
        );
      })}
    </ul>
  );
}

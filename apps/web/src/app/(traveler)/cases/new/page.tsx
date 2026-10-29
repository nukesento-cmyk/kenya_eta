import { Suspense } from "react";
import { connection } from "next/server";
import { Check } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { PageHeader } from "@/components/page-header";
import { getBrandIdBySlug } from "@/features/cases/service";
import { getActivePrice } from "@/features/orders/service";
import { createCaseAction } from "./actions";

const SERVICES = [
  {
    code: "guided_self_service",
    name: "Guided Self-Service",
    summary: "You fill everything in with our step-by-step guide; we check it once before you submit.",
    points: ["Section-by-section guide", "One expert check of answers and documents", "Instructions for the official portal"],
  },
  {
    code: "assisted_preparation",
    name: "Assisted",
    summary: "A reviewer works through your answers and documents with you until everything is right.",
    points: ["Everything in Guided", "Detailed review of every document", "Messages with your reviewer until it's ready"],
  },
  {
    code: "complex_coordination",
    name: "Complex Case",
    summary: "For unusual situations: previous refusals, name changes, dual nationality, tight deadlines.",
    points: ["Everything in Assisted", "A dedicated case specialist", "Help with extra supporting evidence"],
  },
] as const;

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(
    amountMinor / 100,
  );
}

async function ServiceCards({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; error?: string }>;
}) {
  await connection();
  const [{ service, error }] = await Promise.all([searchParams, requireUser()]);
  const brandId = await getBrandIdBySlug(getActiveBrand().slug);
  const prices = await Promise.all(
    SERVICES.map((s) => (brandId ? getActivePrice(brandId, s.code) : Promise.resolve(null))),
  );

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="text-sm text-amber-800">
          {error}
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-3">
        {SERVICES.map((s, i) => {
          const selected = service === s.code;
          const price = prices[i];
          return (
            <form
              key={s.code}
              action={createCaseAction}
              className={`app-card flex flex-col p-6 transition-all duration-300 hover:-translate-y-0.5 ${
                selected ? "ring-2 ring-[var(--color-primary)]" : ""
              } animate-in fade-in-0 slide-in-from-bottom-2`}
              style={{ animationDelay: `${i * 80}ms`, animationFillMode: "both" }}
            >
              <input type="hidden" name="serviceCode" value={s.code} />
              <h2 className="font-serif text-xl font-semibold tracking-tight">{s.name}</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">{s.summary}</p>
              <p className="mt-5 text-2xl font-semibold">
                {price ? formatMoney(price.amountMinor, price.currency) : "—"}
                <span className="ml-1 text-xs font-normal text-[var(--color-muted-fg)]">service fee</span>
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {s.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--app-green-ink)]" />
                    {p}
                  </li>
                ))}
              </ul>
              <button className={`mt-6 w-full ${selected ? "btn-primary" : "btn-secondary"}`}>
                Start {s.name}
              </button>
            </form>
          );
        })}
      </div>
      <p className="text-xs text-[var(--color-muted-fg)]">
        Prices are eTAhelp&apos;s service fee only. The government eTA fee is paid separately on the
        official portal. You pay only once your application is complete.
      </p>
    </div>
  );
}

export default function CreateCasePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; error?: string }>;
}) {
  return (
    <div>
      <PageHeader title="Create Case" description="Select a service to begin." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading services…</p>}>
        <ServiceCards searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

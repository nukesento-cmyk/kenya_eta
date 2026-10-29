import { PageHeader } from "@/components/page-header";
import { createCaseAction } from "./actions";

const SERVICES = [
  { code: "guided_self_service", name: "Guided self-service preparation" },
  { code: "assisted_preparation", name: "Assisted preparation and review" },
  { code: "complex_coordination", name: "Complex case coordination" },
] as const;

export default function NewCasePage() {
  return (
    <div>
      <PageHeader title="New case" description="Pick the assistance level you need." />
      <form action={createCaseAction} className="space-y-4 max-w-md">
        <label className="block">
          <span className="text-sm font-medium">Service</span>
          <select
            name="serviceCode"
            required
            className="mt-1 w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white"
          >
            {SERVICES.map((s) => (
              <option key={s.code} value={s.code}>{s.name}</option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
        >
          Create case
        </button>
      </form>
    </div>
  );
}
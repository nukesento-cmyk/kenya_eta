import { Suspense } from "react";
import { connection } from "next/server";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import type { Check } from "@/lib/config-checks";
import { runSystemChecks } from "@/features/admin/system";

const STYLE = {
  ok: { Icon: CircleCheck, cls: "text-[var(--app-green-ink)]", word: "OK" },
  warn: { Icon: CircleAlert, cls: "text-amber-700", word: "Check" },
  fail: { Icon: CircleX, cls: "text-red-700", word: "Problem" },
} as const;

function CheckList({ title, checks }: { title: string; checks: Check[] }) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      <ul className="app-card divide-y divide-[var(--app-line)]">
        {checks.map((c) => {
          const { Icon, cls, word } = STYLE[c.status];
          return (
            <li key={c.id} className="flex items-start gap-3 px-5 py-4 text-sm">
              <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${cls}`} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {c.label} <span className="sr-only">({word})</span>
                </p>
                <p className="text-[var(--color-muted-fg)]">{c.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Status() {
  await connection();
  await requireStaff("settings.manage");
  const { config, operations } = await runSystemChecks();
  const all = [...config, ...operations];
  const problems = all.filter((c) => c.status === "fail").length;
  const warnings = all.filter((c) => c.status === "warn").length;

  return (
    <div className="space-y-8">
      <p role="status" className={`text-sm font-medium ${problems ? "text-red-700" : warnings ? "text-amber-800" : "text-[var(--app-green-ink)]"}`}>
        {problems
          ? `${problems} problem(s) to fix${warnings ? ` and ${warnings} to check` : ""}.`
          : warnings
            ? `Working, with ${warnings} thing(s) to check.`
            : "Everything looks good."}
      </p>
      <CheckList title="Operations" checks={operations} />
      <CheckList title="Configuration" checks={config} />
      <p className="text-xs text-[var(--color-muted-fg)]">
        Checked just now. Secret values are never shown, only whether they&apos;re set. For uptime
        monitoring, point a monitor at <code>/api/health</code>.
      </p>
    </div>
  );
}

export default function SystemPage() {
  return (
    <div>
      <PageHeader title="System status" description="Is everything set up and running? Check here before launch and whenever something seems off." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Checking…</p>}>
        <Status />
      </Suspense>
    </div>
  );
}

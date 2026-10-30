import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import { EMAIL_SETTINGS } from "@/lib/email-settings";
import { getEmailSettingsDetail } from "@/features/settings/emails";
import { saveEmailSettingsAction } from "./actions";

type Params = { error?: string; saved?: string; unchanged?: string };

const SOURCE_LABEL = {
  admin: "Set here",
  env: "From .env",
  default: "Built-in default",
} as const;

async function EmailSettingsForm({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [, params, detail] = await Promise.all([
    requireStaff("settings.manage"),
    searchParams,
    getEmailSettingsDetail(),
  ]);
  const sender = process.env.EMAIL_FROM;

  return (
    <div className="max-w-2xl space-y-6">
      {params.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {params.error}
        </p>
      )}
      {(params.saved || params.unchanged) && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {params.saved ? "Saved. The whole site uses the new addresses now." : "Nothing changed."}
        </p>
      )}

      {/* key: show the saved values again after each save */}
      <form key={JSON.stringify(detail.values)} action={saveEmailSettingsAction} className="app-card divide-y divide-[var(--app-line)]">
        {EMAIL_SETTINGS.map((s) => {
          const saved = detail.sources[s.key] === "admin" ? detail.values[s.key] ?? "" : "";
          const fallback = detail.defaults[s.key];
          return (
            <div key={s.key} className="space-y-2 p-6">
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor={s.key} className="font-medium">
                  {s.label}
                </label>
                <span className="text-xs text-[var(--color-muted-fg)]">{SOURCE_LABEL[detail.sources[s.key]]}</span>
              </div>
              <p id={`${s.key}-help`} className="text-sm text-[var(--color-muted-fg)]">
                {s.help}
              </p>
              <input
                id={s.key}
                name={s.key}
                type="email"
                defaultValue={saved}
                placeholder={fallback ?? "Not set"}
                aria-describedby={`${s.key}-help ${s.key}-default`}
                className="app-input"
              />
              <p id={`${s.key}-default`} className="text-xs text-[var(--color-muted-fg)]">
                Leave empty to use the default: {fallback ?? "none"}
                {detail.defaultSources[s.key] === "env" ? (
                  <> (from .env, <code>{s.env}</code>)</>
                ) : (
                  <> (set <code>{s.env}</code> in .env to change the default)</>
                )}
                .
              </p>
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-4 p-6">
          <p className="text-xs text-[var(--color-muted-fg)]">Every change is recorded in the audit log.</p>
          <button className="btn-primary">Save addresses</button>
        </div>
      </form>

      <section className="app-card space-y-2 p-6 text-sm">
        <h2 className="font-medium">Sender address</h2>
        <p className="text-[var(--color-muted-fg)]">
          Emails are sent from <strong className="text-[var(--color-fg)]">{sender ?? "not set (no-reply@localhost)"}</strong>.
          It can only be changed in .env (<code>EMAIL_FROM</code>), because your email provider has to verify the
          address first.
        </p>
      </section>
    </div>
  );
}

export default function EmailSettingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div>
      <PageHeader
        title="Email addresses"
        description="Where travelers write to us, and where our alerts go. Defaults come from .env; anything saved here replaces them."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <EmailSettingsForm searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

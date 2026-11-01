import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import { defaultThemeColors, getThemeColors } from "@/features/settings/theme";
import { ThemeEditor } from "./theme-editor";
import { LogoEditor } from "./logo-editor";
import { getSiteLogoUrl } from "@/features/settings/logo";
import { getActiveBrand } from "@/lib/brand-resolver";

async function Appearance({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string; reset?: string; logo?: string }>;
}) {
  await connection();
  const [, params, current, logoUrl] = await Promise.all([
    requireStaff("settings.manage"),
    searchParams,
    getThemeColors(),
    getSiteLogoUrl(),
  ]);

  return (
    <div className="space-y-6">
      {params.error && (
        <p role="alert" className="text-sm text-red-700">
          {params.error}
        </p>
      )}
      {(params.saved || params.reset) && (
        <p role="status" className="text-sm text-green-700">
          {params.saved ? "Colours saved. The whole site uses them now." : "Back to the brand's default colours."}
        </p>
      )}
      {params.logo && (
        <p role="status" className="text-sm text-green-700">
          {params.logo === "saved" ? "Logo saved. It now shows across the site." : "Logo removed. The wordmark is shown instead."}
        </p>
      )}
      <LogoEditor logoUrl={logoUrl} brandName={getActiveBrand().config.displayName} />
      {/* key: start from the saved colours again after each save or reset */}
      <ThemeEditor
        key={JSON.stringify(current)}
        current={current}
        defaults={defaultThemeColors()}
      />
    </div>
  );
}

export default function AppearancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string; reset?: string; logo?: string }>;
}) {
  return (
    <div>
      <PageHeader
        title="Appearance"
        description="The site's logo and colours. Changes apply to every page as soon as you save. Combinations that would be hard to read can't be saved."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Appearance searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

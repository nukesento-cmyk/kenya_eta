import { BrandMark } from "@/components/brand-mark";
import { removeLogoAction, saveLogoAction } from "./actions";

/** Upload or remove the site logo. Without one, the brand name is shown as a wordmark. */
export function LogoEditor({ logoUrl, brandName }: { logoUrl: string | null; brandName: string }) {
  return (
    <section aria-labelledby="logo-title" className="app-card space-y-5 p-6">
      <div>
        <h2 id="logo-title" className="font-semibold">Logo</h2>
        <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
          Shown in the site header, the account and staff menus, and on error pages. Without a logo, your name is
          shown in the site&apos;s serif lettering.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <div className="flex h-20 min-w-48 items-center justify-center rounded-xl border border-[var(--app-line)] bg-[var(--color-bg)] px-6">
          <BrandMark
            logoUrl={logoUrl}
            name={brandName}
            imageClassName="h-10"
            textClassName="font-serif text-xl font-semibold tracking-tight"
          />
        </div>
        <p className="text-sm text-[var(--color-muted-fg)]">
          {logoUrl ? "Your uploaded logo." : "No logo uploaded: showing the wordmark."}
        </p>
      </div>

      <form action={saveLogoAction} className="space-y-3">
        <label htmlFor="logo" className="block text-sm font-medium">
          {logoUrl ? "Replace logo" : "Upload a logo"}
        </label>
        <input
          id="logo"
          name="logo"
          type="file"
          required
          accept="image/svg+xml,image/png,image/webp,image/jpeg"
          aria-describedby="logo-hint"
          className="block w-full text-sm file:mr-4 file:rounded-lg file:border file:border-[var(--app-line-strong)] file:bg-[var(--color-bg)] file:px-4 file:py-2 file:text-sm file:font-medium"
        />
        <p id="logo-hint" className="text-xs text-[var(--color-muted-fg)]">
          SVG (best) or PNG/WebP/JPEG, up to 200 KB. A wide logo about 3–4 times wider than tall works best; it&apos;s
          shown about 32 px high. Use a transparent background.
        </p>
        <button type="submit" className="btn-primary">
          Save logo
        </button>
      </form>

      {logoUrl && (
        <form action={removeLogoAction} className="border-t border-[var(--app-line)] pt-4">
          <button type="submit" className="btn-secondary">
            Remove logo and use the wordmark
          </button>
        </form>
      )}
    </section>
  );
}

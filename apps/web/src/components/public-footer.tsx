import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";

export async function PublicFooter() {
  const { config } = await getActiveBrand();

  return (
    <footer className="border-t border-[var(--color-muted)] mt-16">
      <div className="max-w-6xl mx-auto px-4 py-8 text-sm text-[var(--color-muted)]">
        <div className="flex flex-wrap gap-6 justify-between">
          <div>
            <p className="font-medium text-[var(--color-fg)]">
              {config.legalEntity}
            </p>
            <p>{config.companyAddress}</p>
            <p>
              <a href={`mailto:${config.supportEmail}`}>
                {config.supportEmail}
              </a>
            </p>
          </div>
          <div className="flex gap-6">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
        <p className="mt-6 text-xs">
          {config.displayName} provides assistance only. Government eTA
          approval is issued by Kenyan authorities. We do not guarantee
          approval.
        </p>
      </div>
    </footer>
  );
}
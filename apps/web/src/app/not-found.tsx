import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { StatusScreen } from "@/components/status-screen";

// Any address that doesn't exist. The root layout has no header, so this
// screen brings the logo itself.
export default function NotFound() {
  const { config } = getActiveBrand();
  return (
    <main>
      <StatusScreen
        eyebrow="Error 404"
        title="Page not found"
        brand={{ name: config.displayName, logoUrl: config.logoUrl }}
        actions={
          <>
            <Link href="/" className="btn-primary">Go to the home page</Link>
            <Link href="/help" className="btn-secondary">Get help</Link>
          </>
        }
      >
        <p>This page could not be found. The link may be mistyped, or the page may have moved.</p>
      </StatusScreen>
    </main>
  );
}

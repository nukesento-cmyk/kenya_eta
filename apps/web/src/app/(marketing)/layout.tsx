import { Suspense } from "react";
import { PublicHeader } from "@/components/public-header";

// The header's menus read the current address (to mark the current page).
// On pages whose address has an unknown part, like the personal /confirm/<token>
// and /upload/<token> links, that address isn't known while the build
// prerenders, so the header needs a Suspense boundary there: it then arrives a
// moment after the page. Every other page is unaffected (built complete).
function HeaderPlaceholder() {
  return <div aria-hidden="true" className="sticky top-0 z-40 h-[4.5rem] sm:h-20 print:hidden" />;
}

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <Suspense fallback={<HeaderPlaceholder />}>
        <PublicHeader />
      </Suspense>
      <main className="flex-1">{children}</main>
    </div>
  );
}

import { PageLoader } from "./approval-loader";

/**
 * While a signed-in page loads (route loading.tsx and layout fallbacks): the
 * Approval Orbit loader, centred, with a plain-words label.
 */
export function PageSkeleton({ padded = false, label }: { padded?: boolean; label?: string }) {
  return <PageLoader padded={padded} label={label} />;
}

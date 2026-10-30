"use client";

import { ErrorScreen } from "@/components/error-screen";

// Traveler area: keeps the side navigation, replaces only the page.
export default function TravelerError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} home={{ href: "/cases", label: "Go to My Cases" }} />;
}

"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function StaffError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} home={{ href: "/admin", label: "Go to Overview" }} />;
}

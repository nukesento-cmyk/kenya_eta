import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";

// Shown for a case that doesn't exist or belongs to someone else. We don't
// say which: that would confirm another person's case exists.
export default function TravelerNotFound() {
  return (
    <StatusScreen
      eyebrow="Error 404"
      title="Case not found"
      actions={
        <>
          <Link href="/cases" className="btn-primary">Go to My Cases</Link>
          <Link href="/cases/new" className="btn-secondary">Start a new case</Link>
        </>
      }
    >
      <p>This case could not be found. Check the link, or open it from My Cases.</p>
    </StatusScreen>
  );
}

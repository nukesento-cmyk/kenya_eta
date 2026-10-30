import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";

export default function StaffNotFound() {
  return (
    <StatusScreen
      eyebrow="Error 404"
      title="Not found"
      actions={<Link href="/admin/cases" className="btn-primary">Go to Cases</Link>}
    >
      <p>This record could not be found. It may have been removed, or the link may be wrong.</p>
    </StatusScreen>
  );
}

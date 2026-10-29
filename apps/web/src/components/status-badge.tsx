const STYLES: Record<string, string> = {
    draft: "bg-gray-100 text-gray-700",
    awaiting_payment: "bg-amber-100 text-amber-800",
    in_progress: "bg-blue-100 text-blue-800",
    awaiting_customer: "bg-amber-100 text-amber-800",
    under_review: "bg-purple-100 text-purple-800",
    ready_for_handoff: "bg-teal-100 text-teal-800",
    handed_off: "bg-indigo-100 text-indigo-800",
    completed: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800",
  };
  
  export function StatusBadge({ status }: { status: string }) {
    const cls = STYLES[status] ?? "bg-gray-100 text-gray-700";
    return (
      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${cls}`}>
        {status.replace(/_/g, " ")}
      </span>
    );
  }
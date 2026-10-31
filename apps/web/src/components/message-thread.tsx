import { formatWhen } from "@/lib/format-when";

export interface ThreadMessage {
  id: string;
  authorRole: "traveler" | "staff" | "system";
  authorEmail: string | null;
  kind: "message" | "correction_request" | "internal_note";
  body: string;
  createdAt: Date | string;
}

const KIND_STYLE: Record<ThreadMessage["kind"], string> = {
  message: "border-[var(--color-muted)]",
  correction_request: "border-amber-400 bg-amber-50",
  internal_note: "border-dashed border-gray-400 bg-gray-50",
};

export function MessageThread({
  messages,
  viewer,
}: {
  messages: ThreadMessage[];
  viewer: "traveler" | "staff";
}) {
  if (messages.length === 0) {
    return <p className="text-sm text-[var(--color-muted-fg)]">No messages yet.</p>;
  }
  return (
    <ol className="space-y-3">
      {messages.map((m) => {
        const who =
          m.authorRole === "traveler"
            ? viewer === "traveler"
              ? "You"
              : m.authorEmail ?? "Traveler"
            : viewer === "staff"
              ? m.authorEmail ?? "Staff"
              : "eTAhelp team";
        return (
          <li key={m.id} className={`p-3 rounded-md border text-sm ${KIND_STYLE[m.kind]}`}>
            <p className="text-xs text-[var(--color-muted-fg)] mb-1 break-words">
              {who}
              {m.kind === "correction_request" && " · correction requested"}
              {m.kind === "internal_note" && " · internal note (staff only)"}
              {" · "}
              {formatWhen(m.createdAt)}
            </p>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
          </li>
        );
      })}
    </ol>
  );
}

import { formatWhen } from "@/lib/format-when";

export interface TimelineEvent {
    id: string;
    eventType: string;
    toStatus?: string | null;
    createdAt: Date | string;
    metadata?: Record<string, unknown>;
  }
  
  export function CaseTimeline({ events }: { events: TimelineEvent[] }) {
    if (events.length === 0) {
      return <p className="text-sm text-[var(--color-muted-fg)]">No events yet.</p>;
    }
    return (
      <ol className="space-y-3">
        {events.map((e) => (
          <li key={e.id} className="flex gap-3 text-sm">
            <span className="w-2 h-2 rounded-full mt-1.5 bg-[var(--color-primary)] shrink-0" />
            <div className="min-w-0">
              <p className="font-medium break-words">{e.eventType.replace(/_/g, " ")}</p>
              {e.toStatus && (
                <p className="text-xs text-[var(--color-muted-fg)]">→ {e.toStatus}</p>
              )}
              <p className="text-xs text-[var(--color-muted-fg)]">
                {formatWhen(e.createdAt)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    );
  }
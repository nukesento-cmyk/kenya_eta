/** Placeholder while a signed-in page loads: a heading and a few cards. */
export function PageSkeleton({ padded = false }: { padded?: boolean }) {
  const bar = "rounded-md bg-[var(--app-navy-tint)] motion-safe:animate-pulse";
  return (
    <div role="status" aria-live="polite" className={padded ? "mx-auto w-full max-w-5xl p-8" : "w-full"}>
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true">
        <div className={`h-8 w-56 ${bar}`} />
        <div className={`mt-3 h-4 w-80 max-w-full ${bar}`} />
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="app-card space-y-3 p-5">
              <div className={`h-3 w-20 ${bar}`} />
              <div className={`h-6 w-28 ${bar}`} />
            </div>
          ))}
        </div>
        <div className="app-card mt-6 space-y-4 p-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`h-4 ${i % 2 ? "w-2/3" : "w-full"} ${bar}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

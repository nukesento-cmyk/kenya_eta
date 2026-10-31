/**
 * A date and time in Kenya time, labelled ("30 Oct 2026, 16:25 EAT"), so it
 * reads the same whatever time zone the server runs in (Vercel uses UTC) and
 * for travelers abroad.
 */
export function formatWhen(d: Date | string) {
  return new Date(d).toLocaleString("en-KE", {
    // dateStyle/timeStyle can't be combined with timeZoneName, so spell it out.
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Nairobi",
    timeZoneName: "short",
  });
}

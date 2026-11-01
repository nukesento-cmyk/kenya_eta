// Turns Supabase auth errors into messages we can show people. Network and
// server failures ("fetch failed", 5xx) are logged with detail and shown as a
// generic "try again", never as raw library text.
export const SERVICE_UNAVAILABLE =
  "We couldn't reach our sign-in service. Please try again in a minute. If it keeps happening, contact support.";

export function friendlyAuthError(
  context: string,
  error: { message: string; status?: number; name?: string },
): string {
  const isOutage =
    error.name === "AuthRetryableFetchError" ||
    /fetch failed|network|ECONNREFUSED|ENOTFOUND/i.test(error.message) ||
    (error.status !== undefined && error.status >= 500);

  if (isOutage) {
    console.error(`[${context}] auth service unreachable:`, error.name, error.status, error.message);
    return SERVICE_UNAVAILABLE;
  }
  console.error(`[${context}] auth error:`, error.status, error.message);
  return error.message;
}

/**
 * Strips personal data from Sentry events before they leave the server or
 * browser. eTAhelp handles passport details, so error reports must carry the
 * error and where it happened — never who it happened to or what they typed.
 *
 * Kept: exception type/message/stack, route, release, environment, case and
 * order ids (opaque UUIDs). Removed: user, cookies, headers, request bodies,
 * query strings, email addresses anywhere in text.
 */

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function redactText(value: string): string {
  return value.replace(EMAIL, "[email]");
}

function stripQuery(url: string): string {
  const i = url.indexOf("?");
  return i === -1 ? url : `${url.slice(0, i)}?[filtered]`;
}

// Loosely typed on purpose: works with every Sentry event shape and version.
// (A generic like <E extends any> would be treated as unknown by TypeScript.)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyEvent = any;

export function scrubEvent(event: AnyEvent): AnyEvent {
  if (!event || typeof event !== "object") return event;

  delete event.user;
  delete event.server_name; // the host machine's name

  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.env;
    delete event.request.query_string;
    if (typeof event.request.url === "string") {
      event.request.url = stripQuery(event.request.url);
    }
  }

  if (typeof event.message === "string") event.message = redactText(event.message);

  for (const ex of event.exception?.values ?? []) {
    if (typeof ex.value === "string") ex.value = redactText(ex.value);
    // Local variable values in stack frames can hold form data.
    for (const frame of ex.stacktrace?.frames ?? []) delete frame.vars;
  }

  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs
      .filter((b: AnyEvent) => b?.category !== "console")
      .map(scrubBreadcrumb);
  }

  delete event.extra;
  return event;
}

export function scrubBreadcrumb(crumb: AnyEvent): AnyEvent {
  if (!crumb || typeof crumb !== "object") return crumb;
  if (typeof crumb.message === "string") crumb.message = redactText(crumb.message);
  const data = crumb.data;
  if (data && typeof data === "object") {
    for (const key of ["url", "from", "to"]) {
      if (typeof data[key] === "string") data[key] = stripQuery(data[key]);
    }
    delete data.body;
    delete data.request_body;
    delete data.response_body;
  }
  return crumb;
}

/** Shared options for every runtime (browser, Node.js server, edge). */
export const sentryBaseOptions = {
  // No DSN = Sentry stays off (e.g. local development).
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  // Performance traces: a sample in production is enough to spot slow pages.
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  // Don't attach IP addresses, cookies or user details.
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: (crumb: AnyEvent) =>
    crumb?.category === "console" ? null : scrubBreadcrumb(crumb),
};

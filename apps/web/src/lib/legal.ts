/**
 * Version of the Terms of Service + Privacy Notice shown on /terms and
 * /privacy. Bump it whenever their wording changes: acceptance is recorded
 * against this value (profiles.terms_version at sign-up, orders.terms_version
 * at checkout), so you can always tell which text someone agreed to.
 */
export const LEGAL_VERSION = "2026-10-30";

/** "draft" shows a notice on both pages until the adviser signs them off. */
export const LEGAL_STATUS: "draft" | "final" = "draft";

/**
 * The site's email addresses. Each one comes from, in order:
 *   1. a value an admin saved on Staff → Email addresses;
 *   2. the matching variable in .env (the default);
 *   3. a fallback (the brand's support address, or none).
 * Pure: no database or framework, so it's unit-tested.
 */
export const EMAIL_SETTINGS = [
  {
    key: "support_email",
    env: "SUPPORT_EMAIL",
    label: "Support email",
    help: "Shown across the website, the Terms and the Refund policy for travelers to write to.",
  },
  {
    key: "privacy_email",
    env: "PRIVACY_EMAIL",
    label: "Privacy contact",
    help: "Shown in the Privacy Notice and data downloads, for data-protection requests. Defaults to the support email.",
  },
  {
    key: "contact_inbox",
    env: "CONTACT_INBOX_EMAIL",
    label: "Contact form inbox",
    help: "Where messages from the contact form are delivered. Defaults to the support email.",
  },
  {
    key: "staff_notify_email",
    env: "STAFF_NOTIFY_EMAIL",
    label: "Team alerts",
    help: "Gets alerts about unassigned cases, such as payments that need a refund. Leave empty to send none.",
  },
] as const;

export type EmailSettingKey = (typeof EMAIL_SETTINGS)[number]["key"];
/** Support, privacy and contact always have an address; team alerts may not. */
export type EmailSettings = {
  support_email: string;
  privacy_email: string;
  contact_inbox: string;
  staff_notify_email: string | null;
};
export type EmailSource = "admin" | "env" | "default";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function isEmail(value: string) {
  return value.length <= 254 && EMAIL.test(value);
}

export function resolveEmailSettings(
  saved: Partial<Record<string, string>>,
  env: Record<string, string | undefined>,
  brandSupportEmail: string,
): {
  values: EmailSettings;
  sources: Record<EmailSettingKey, EmailSource>;
  /** What each address goes back to when the admin's value is removed. */
  defaults: Record<EmailSettingKey, string | null>;
  /** Where that default comes from. */
  defaultSources: Record<EmailSettingKey, "env" | "default">;
} {
  const pick = (key: EmailSettingKey, envName: string, fallback: string | null) => {
    const fromEnv = env[envName]?.trim();
    const envValue = fromEnv && isEmail(fromEnv) ? fromEnv : null;
    const fromAdmin = saved[key]?.trim();
    const adminValue = fromAdmin && isEmail(fromAdmin) ? fromAdmin : null;
    const def = envValue ?? fallback;
    const defSource = envValue ? ("env" as const) : ("default" as const);
    if (adminValue) return { value: adminValue, source: "admin" as const, def, defSource };
    return { value: def, source: defSource, def, defSource };
  };

  const support = pick("support_email", "SUPPORT_EMAIL", brandSupportEmail);
  const privacy = pick("privacy_email", "PRIVACY_EMAIL", support.value);
  const contact = pick("contact_inbox", "CONTACT_INBOX_EMAIL", support.value);
  const staff = pick("staff_notify_email", "STAFF_NOTIFY_EMAIL", null);

  return {
    // These three always fall back to the brand's address, so never null.
    values: {
      support_email: support.value as string,
      privacy_email: privacy.value as string,
      contact_inbox: contact.value as string,
      staff_notify_email: staff.value,
    },
    sources: {
      support_email: support.source,
      privacy_email: privacy.source,
      contact_inbox: contact.source,
      staff_notify_email: staff.source,
    },
    defaults: {
      support_email: support.def,
      privacy_email: privacy.def,
      contact_inbox: contact.def,
      staff_notify_email: staff.def,
    },
    defaultSources: {
      support_email: support.defSource,
      privacy_email: privacy.defSource,
      contact_inbox: contact.defSource,
      staff_notify_email: staff.defSource,
    },
  };
}

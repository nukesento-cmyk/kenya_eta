/** Contact form topics and checks. No database: safe in the browser and in unit tests. */
export const CONTACT_TOPICS = {
  before_applying: "A question before I apply",
  my_case: "My case",
  payment: "A payment or refund",
  privacy: "Privacy or my data",
  other: "Something else",
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPICS;

export type ContactInput = {
  name: string;
  email: string;
  topic: string;
  caseReference: string;
  message: string;
};

export type ContactErrors = Partial<Record<keyof ContactInput, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContact(input: ContactInput): ContactErrors {
  const errors: ContactErrors = {};
  if (!input.name || input.name.length > 100) errors.name = "Enter your name.";
  if (!EMAIL.test(input.email) || input.email.length > 254) errors.email = "Enter an email address we can reply to.";
  if (!Object.hasOwn(CONTACT_TOPICS, input.topic)) errors.topic = "Choose what your message is about.";
  if (input.caseReference.length > 64) errors.caseReference = "That case reference is too long.";
  if (input.message.length < 10) errors.message = "Tell us a little more (at least 10 characters).";
  else if (input.message.length > 4000) errors.message = "Please keep your message under 4,000 characters.";
  return errors;
}

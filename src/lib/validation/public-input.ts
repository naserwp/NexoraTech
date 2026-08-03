const EMAIL_MAX = 254;
const NAME_MAX = 100;
const SUBJECT_MAX = 160;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 5000;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: readonly string[] };

export type PublicRequestProtectionResult = {
  rateLimitPassed: boolean;
  spamCheckPassed: boolean;
};

export type ContactInput = {
  name: string;
  email: string;
  subject: string;
  message: string;
  consent: boolean;
  companyWebsite?: string;
};

export type NewsletterInput = {
  email: string;
  consent: boolean;
};

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function isReasonableEmail(value: string) {
  return (
    value.length >= 3 &&
    value.length <= EMAIL_MAX &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}

export function validateContactInput(
  input: ContactInput,
  protection: PublicRequestProtectionResult,
): ValidationResult<ContactInput> {
  const value = {
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    subject: input.subject.trim(),
    message: input.message.trim(),
    consent: input.consent,
    companyWebsite: input.companyWebsite?.trim() ?? "",
  };
  const errors: string[] = [];

  if (!value.name || value.name.length > NAME_MAX) errors.push("Name is invalid.");
  if (!isReasonableEmail(value.email)) errors.push("Email is invalid.");
  if (!value.subject || value.subject.length > SUBJECT_MAX) errors.push("Subject is invalid.");
  if (value.message.length < MESSAGE_MIN || value.message.length > MESSAGE_MAX) {
    errors.push("Message length is invalid.");
  }
  if (!value.consent) errors.push("Consent is required.");
  if (value.companyWebsite) errors.push("Spam check failed.");
  if (!protection.rateLimitPassed) errors.push("Rate limit exceeded.");
  if (!protection.spamCheckPassed) errors.push("Spam protection failed.");

  return errors.length ? { ok: false, errors } : { ok: true, value };
}

export function validateNewsletterInput(
  input: NewsletterInput,
  protection: PublicRequestProtectionResult,
): ValidationResult<NewsletterInput> {
  const value = { email: normalizeEmail(input.email), consent: input.consent };
  const errors: string[] = [];

  if (!isReasonableEmail(value.email)) errors.push("Email is invalid.");
  if (!value.consent) errors.push("Consent is required.");
  if (!protection.rateLimitPassed) errors.push("Rate limit exceeded.");
  if (!protection.spamCheckPassed) errors.push("Spam protection failed.");

  return errors.length ? { ok: false, errors } : { ok: true, value };
}

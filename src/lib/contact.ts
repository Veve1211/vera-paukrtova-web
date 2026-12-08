/** Limits shared by the contact form and the server that sends the message. */
export const CONTACT_LIMITS = { emailMax: 254, messageMin: 20, messageMax: 4000 } as const;

export type ContactInput = { email: string; message: string };

export type ContactCheck = { ok: true; data: ContactInput } | { ok: false; error: string };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Validates what the visitor sent. Plain text only: the message is mailed as text, never
 * rendered as HTML, so nothing needs escaping here.
 */
export type ContactRaw = {
  email?: unknown;
  message?: unknown;
  website?: unknown;
  turnstile?: unknown;
};

export function checkContact(raw: ContactRaw): ContactCheck {
  const email = typeof raw.email === "string" ? raw.email.trim() : "";
  const message = typeof raw.message === "string" ? raw.message.trim() : "";

  if (!email || email.length > CONTACT_LIMITS.emailMax || !EMAIL.test(email)) {
    return { ok: false, error: "email" };
  }
  if (message.length < CONTACT_LIMITS.messageMin) return { ok: false, error: "short" };
  if (message.length > CONTACT_LIMITS.messageMax) return { ok: false, error: "long" };
  // Nonsense guard: a real message has at least two words with letters in them.
  if ((message.match(/\p{L}{2,}/gu) ?? []).length < 2) return { ok: false, error: "short" };
  return { ok: true, data: { email, message } };
}

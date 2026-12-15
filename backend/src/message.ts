export const messageLimit = 2000;
export const emailLimit = 254;

// A single plain mailbox. Display names and header syntax are not accepted.
export function isMailbox(value: string) {
  if (value.length > emailLimit || /\s/.test(value)) return false;
  const [name, domain, extra] = value.split("@");
  if (!name || name.length > 64 || !domain || extra !== undefined) return false;
  if (!/^[a-z0-9_+%'~-]+(?:\.[a-z0-9_+%'~-]+)*$/i.test(name)) return false;
  const labels = domain.split(".");
  return (
    labels.length > 1 &&
    labels.every((part) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part),
    ) &&
    /^[a-z]{2,63}$/i.test(labels[labels.length - 1])
  );
}

export type Message = { message: string; email: string };

export function parseMessage(input: unknown): Message | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  if (
    Object.keys(input).some(
      (key) => !["message", "email", "website"].includes(key),
    )
  )
    return null;
  const {
    message,
    email = "",
    website = "",
  } = input as Record<string, unknown>;
  if (
    website !== "" ||
    typeof email !== "string" ||
    (email !== "" && !isMailbox(email))
  )
    return null;
  if (typeof message !== "string" || message.length > messageLimit) return null;
  const text = message.replace(/\r\n?/g, "\n").trim();
  if (!text || !text.replace(/[\s\u200b-\u200f\u2060\ufeff]/gu, ""))
    return null;
  for (const char of text) {
    if (char.charCodeAt(0) < 32 && char !== "\n" && char !== "\t") return null;
  }
  return { message: text, email };
}

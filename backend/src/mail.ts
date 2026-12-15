import { isMailbox, type Message } from "./message.ts";

export type Mailer = {
  mode: "live" | "mock";
  send: (
    note: Message,
    key: string,
  ) => Promise<"accepted" | "limited" | "failed">;
};
export type MailEnv = {
  CONTACT_MODE?: string;
  CONTACT_FROM?: string;
  CONTACT_TO?: string;
  RESEND_API_KEY?: string;
};

export function resend(env: MailEnv, deliver = fetch): Mailer | null {
  const { CONTACT_FROM: from, CONTACT_TO: to, RESEND_API_KEY: key } = env;
  if (
    env.CONTACT_MODE !== "resend" ||
    !key?.trim() ||
    !from ||
    !to ||
    !isMailbox(from) ||
    !isMailbox(to)
  )
    return null;

  return {
    mode: "live",
    async send({ message, email }, idempotencyKey) {
      const response = await deliver("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
          "User-Agent": "portfolio-nqs/1.0",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "Lời nhắn từ portfolio",
          text: message,
          ...(email ? { reply_to: email } : {}),
        }),
      });
      if (response.status === 429) return "limited";
      if (!response.ok) return "failed";
      const result = await response.json();
      return typeof result?.id === "string" && result.id.trim()
        ? "accepted"
        : "failed";
    },
  };
}

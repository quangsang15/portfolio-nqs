import type { Message } from "./message.ts";
import type { Mailer } from "./mail.ts";

export function memoryMailbox() {
  const messages: Message[] = [];
  const mailer: Mailer = {
    mode: "mock",
    async send(note) {
      messages.push(note);
      if (messages.length > 10) messages.shift();
      return "accepted";
    },
  };
  return { mailer, messages };
}

import { createContact } from "../../src/contact.ts";
import { resend, type MailEnv } from "../../src/mail.ts";

const handle = createContact();

// Fetch-compatible endpoint. Cloudflare Pages supplies the client address here.
export function onRequest({
  request,
  env,
}: {
  request: Request;
  env: MailEnv;
}) {
  return handle(
    request,
    request.headers.get("CF-Connecting-IP") || "unknown",
    resend(env),
  );
}

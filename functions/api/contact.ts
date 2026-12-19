import {
  contactLimits,
  createContact,
  type ContactEnv,
} from "../../backend/src/contact.ts";
import { resend, type MailEnv } from "../../backend/src/mail.ts";

const handle = createContact();

// Fetch-compatible endpoint. Cloudflare Pages supplies the client address here.
export function onRequest({
  request,
  env,
}: {
  request: Request;
  env: MailEnv & ContactEnv;
}) {
  return handle(
    request,
    request.headers.get("CF-Connecting-IP") || "unknown",
    resend(env),
    contactLimits(env),
  );
}

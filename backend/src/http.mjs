import { createServer } from "node:http";
import { isIP } from "node:net";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { contactLimits, createContact } from "./contact.ts";
import { memoryMailbox } from "./local.ts";
import { resend } from "./mail.ts";

// Production is loopback-only behind one trusted reverse proxy. Do not infer
// the public origin or the client address from arbitrary forwarding chains.
export async function startApi({
  port = 8787,
  mock = false,
  production = false,
  live = false,
} = {}) {
  if ((production || live) && mock)
    throw new Error("Mock delivery is local only");
  const mailer =
    production || live
      ? resend(process.env)
      : mock
        ? memoryMailbox().mailer
        : null;
  if (live && !mailer)
    throw new Error(
      "Live delivery needs CONTACT_FROM, CONTACT_TO and RESEND_API_KEY",
    );
  const publicOrigin = production ? process.env.PUBLIC_ORIGIN : undefined;
  if (
    production &&
    (!publicOrigin ||
      !publicOrigin.startsWith("https://") ||
      new URL(publicOrigin).origin !== publicOrigin)
  ) {
    throw new Error(
      "Set PUBLIC_ORIGIN to the public HTTPS origin without a trailing slash",
    );
  }
  const handle = createContact();
  const limits = contactLimits(process.env);
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    async (req, res) => {
      if (req.url?.split("?")[0] !== "/api/contact") {
        res.writeHead(404).end();
        return;
      }
      const host = req.headers.host ?? "";
      if (!production && !/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(host)) {
        res.writeHead(403).end();
        return;
      }
      try {
        const headers = new Headers();
        for (const key of [
          "content-length",
          "content-type",
          "origin",
          "sec-fetch-site",
        ]) {
          const value = req.headers[key];
          if (typeof value === "string") headers.set(key, value);
        }
        const request = new Request(
          (publicOrigin ?? "http://" + host) + "/api/contact",
          {
            headers,
            method: req.method,
            body: req.method === "POST" ? req : undefined,
            duplex: "half",
          },
        );
        const ip = req.headers["x-real-ip"];
        const client =
          production && typeof ip === "string" && isIP(ip)
            ? ip
            : (req.socket.remoteAddress ?? "local");
        const response = await handle(request, client, mailer, limits);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      } catch {
        res.writeHead(500, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        res.end('{"status":"failed"}');
      }
    },
  );
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const production = process.argv.includes("--production");
  const live = process.argv.includes("--live");
  const api = await startApi({
    production,
    live,
    mock: process.argv.includes("--mock"),
    port: Number(process.env.PORT || 8787),
  });
  console.log(
    "Contact API (" +
      (production || live ? "live" : "disabled") +
      ") on http://127.0.0.1:" +
      api.address().port,
  );
}

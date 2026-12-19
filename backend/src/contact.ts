import { parseMessage } from "./message.ts";
import type { Mailer } from "./mail.ts";

const byteLimit = 12 * 1024;
const minute = 60_000;
export type ContactLimits = {
  sends: number;
  attempts: number;
  total: number;
};
export type ContactEnv = {
  CONTACT_MAX_SENDS_PER_MINUTE?: string;
  CONTACT_MAX_ATTEMPTS_PER_MINUTE?: string;
  CONTACT_MAX_TOTAL_SENDS_PER_MINUTE?: string;
};
const defaults: ContactLimits = { sends: 3, attempts: 12, total: 30 };

function positive(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 1000
    ? parsed
    : fallback;
}

export function contactLimits(env: ContactEnv): ContactLimits {
  return {
    sends: positive(env.CONTACT_MAX_SENDS_PER_MINUTE, defaults.sends),
    attempts: positive(env.CONTACT_MAX_ATTEMPTS_PER_MINUTE, defaults.attempts),
    total: positive(env.CONTACT_MAX_TOTAL_SENDS_PER_MINUTE, defaults.total),
  };
}

function json(status: number, result: string) {
  return Response.json(
    { status: result },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}

async function readNote(request: Request) {
  if (Number(request.headers.get("content-length")) > byteLimit) return "large";
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let raw = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > byteLimit) {
        await reader.cancel();
        return "large";
      }
      raw += decoder.decode(value, { stream: true });
    }
    return parseMessage(JSON.parse(raw + decoder.decode()));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function digest(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

// Per-process guardrails. Only counts, digests and expiry times survive a request.
export function createContact(now = Date.now) {
  const callers = new Map<
    string,
    { attempts: number; sends: number; until: number }
  >();
  const recent = new Map<string, number>();
  const pending = new Set<string>();
  let global = { count: 0, until: 0 };

  return async function contact(
    request: Request,
    client: string,
    mailer: Mailer | null,
    limits: ContactLimits = defaults,
  ) {
    // Never disclose the delivery provider or whether this is a local mock.
    if (request.method === "GET")
      return json(200, mailer ? "ready" : "disabled");
    if (request.method !== "POST") return json(405, "method");
    if (!mailer) return json(503, "disabled");
    const origin = new URL(request.url).origin;
    const site = request.headers.get("sec-fetch-site");
    if (
      request.headers.get("origin") !== origin ||
      (site && site !== "same-origin")
    )
      return json(403, "forbidden");
    const type = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (type !== "application/json") return json(415, "invalid");

    const ip = await digest(client);
    const time = now();
    if (time >= global.until) global = { count: 0, until: time + minute };
    for (const [key, entry] of callers)
      if (entry.until <= time) callers.delete(key);
    for (const [key, expiry] of recent) if (expiry <= time) recent.delete(key);
    if (!callers.has(ip) && callers.size >= 512) return json(429, "limited");
    const caller = callers.get(ip) ?? {
      attempts: 0,
      sends: 0,
      until: time + minute,
    };
    callers.set(ip, caller);
    if (++caller.attempts > limits.attempts) return json(429, "limited");

    const note = await readNote(request);
    if (note === "large") return json(413, "invalid");
    if (!note) return json(400, "invalid");

    // Identical retries share a key, even after an ambiguous provider timeout.
    const key =
      "portfolio/" +
      (await digest(
        JSON.stringify([mailer.mode, note.email || ip, note.message]),
      ));
    if (recent.has(key)) return json(202, "accepted");
    if (pending.has(key)) return json(409, "busy");
    if (
      caller.sends >= limits.sends ||
      global.count >= limits.total ||
      pending.size >= 8 ||
      recent.size >= 240
    )
      return json(429, "limited");
    caller.sends++;
    global.count++;
    pending.add(key);
    try {
      const result = await mailer.send(note, key);
      if (result === "limited") return json(429, "limited");
      if (result !== "accepted") return json(502, "failed");
      recent.set(key, now() + 5 * minute);
      return json(202, "accepted");
    } catch {
      return json(502, "failed");
    } finally {
      pending.delete(key);
    }
  };
}

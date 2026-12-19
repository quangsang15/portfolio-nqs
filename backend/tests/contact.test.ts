import { describe, expect, it, vi } from "vitest";
import { contactLimits, createContact } from "../src/contact.ts";
import { memoryMailbox } from "../src/local.ts";
import { resend, type Mailer } from "../src/mail.ts";
import { onRequest } from "../../functions/api/contact.ts";

const origin = "https://portfolio.example";
const url = origin + "/api/contact";
const note = { email: "visitor@example.org", message: "Chào Sáng 👋" };
const config = {
  CONTACT_MODE: "resend",
  CONTACT_FROM: "from@example.org",
  CONTACT_TO: "to@example.org",
  RESEND_API_KEY: "dummy",
};
function post(data: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      ...headers,
    },
    body: typeof data === "string" ? data : JSON.stringify(data),
  });
}

describe("portfolio contact", () => {
  it("fails closed without a complete production configuration, even for a local mock flag", async () => {
    for (const env of [
      {},
      { ...config, CONTACT_MODE: "mock" },
      { ...config, CONTACT_FROM: "" },
      { ...config, CONTACT_TO: "" },
      { ...config, RESEND_API_KEY: "" },
    ]) {
      const result = await onRequest({ request: new Request(url), env });
      expect(await result.json()).toEqual({ status: "disabled" });
      expect((await onRequest({ request: post(note), env })).status).toBe(503);
    }
  });
  it("requires same-origin JSON and does not depend on a client mode header", async () => {
    const { mailer, messages } = memoryMailbox();
    const handle = createContact();
    const run = (req: Request) => handle(req, "test", mailer);
    expect(
      (await run(post(note, { origin: "https://elsewhere.example" }))).status,
    ).toBe(403);
    expect(
      (await run(post(note, { "sec-fetch-site": "cross-site" }))).status,
    ).toBe(403);
    expect(
      (await run(post(note, { "content-type": "text/plain" }))).status,
    ).toBe(415);
    expect((await run(new Request(url, { method: "PUT" }))).status).toBe(405);
    expect(messages).toHaveLength(0);
  });
  it("rejects malformed bodies, mailbox injection, honeypots and routing controls", async () => {
    const { mailer, messages } = memoryMailbox();
    const run = createContact();
    for (const bad of [
      "{",
      null,
      [],
      { message: " \u200b " },
      { message: "a\u0000b" },
      { message: "a".repeat(2001) },
      { ...note, email: "Alex <visitor@example.org>" },
      { ...note, email: "a@example.org\r\nBcc: other@example.org" },
      { ...note, website: "filled" },
      { ...note, to: "elsewhere@example.org" },
      { ...note, from: note.email },
      { ...note, subject: "other" },
    ]) {
      expect((await run(post(bad), "test", mailer)).status).toBe(400);
    }
    expect(
      (await run(post({ message: "á".repeat(7000) }), "large", mailer)).status,
    ).toBe(413);
    expect(
      (await run(post(note, { "content-length": "20000" }), "large", mailer))
        .status,
    ).toBe(413);
    expect(messages).toHaveLength(0);
  });
  it("records local mock messages only in memory and exposes only ready or disabled", async () => {
    const { mailer, messages } = memoryMailbox();
    const handle = createContact();
    const response = await handle(post(note), "test", mailer);
    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "accepted" });
    expect(messages).toEqual([note]);
    const probe = new Request(url);
    const availability = await (await handle(probe, "test", mailer)).text();
    expect(JSON.parse(availability)).toEqual({ status: "ready" });
    expect(availability).not.toMatch(/mock|live|resend/i);
  });
  it("limits bursts per client, ignores forwarded client headers and recovers", async () => {
    let time = 0;
    const handle = createContact(() => time);
    const { mailer, messages } = memoryMailbox();
    const send = (i: number, ip = "test") =>
      handle(
        post({ message: String(i) }, { "x-forwarded-for": String(i) }),
        ip,
        mailer,
      );
    for (const i of [1, 2, 3]) expect((await send(i)).status).toBe(202);
    const limited = await send(4);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await send(4, "another")).status).toBe(202);
    time += 60001;
    expect((await send(5)).status).toBe(202);
    expect(messages).toHaveLength(5);
  });
  it("reads configurable server-side limits and falls back on invalid values", async () => {
    expect(contactLimits({})).toEqual({ sends: 3, attempts: 12, total: 30 });
    expect(
      contactLimits({
        CONTACT_MAX_SENDS_PER_MINUTE: "5",
        CONTACT_MAX_ATTEMPTS_PER_MINUTE: "20",
        CONTACT_MAX_TOTAL_SENDS_PER_MINUTE: "40",
      }),
    ).toEqual({ sends: 5, attempts: 20, total: 40 });
    expect(
      contactLimits({
        CONTACT_MAX_SENDS_PER_MINUTE: "0",
        CONTACT_MAX_ATTEMPTS_PER_MINUTE: "nope",
        CONTACT_MAX_TOTAL_SENDS_PER_MINUTE: "-1",
      }),
    ).toEqual({ sends: 3, attempts: 12, total: 30 });
    const handle = createContact(() => 0);
    const { mailer, messages } = memoryMailbox();
    const limits = { sends: 1, attempts: 12, total: 30 };
    expect(
      (await handle(post({ message: "first" }), "custom", mailer, limits))
        .status,
    ).toBe(202);
    expect(
      (await handle(post({ message: "second" }), "custom", mailer, limits))
        .status,
    ).toBe(429);
    expect(messages).toHaveLength(1);
    const capped = { sends: 5, attempts: 12, total: 1 };
    const cappedHandle = createContact(() => 0);
    const other = memoryMailbox();
    expect(
      (await cappedHandle(post({ message: "one" }), "a", other.mailer, capped))
        .status,
    ).toBe(202);
    expect(
      (await cappedHandle(post({ message: "two" }), "b", other.mailer, capped))
        .status,
    ).toBe(429);
    expect(other.messages).toHaveLength(1);
  });
  it("deduplicates simultaneous clicks and completed retries", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const send = vi.fn(async () => {
      await gate;
      return "accepted" as const;
    });
    const mailer: Mailer = { mode: "mock", send };
    const route = createContact();
    const submit = () => route(post(note), "test", mailer);
    const pending = submit();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect((await submit()).status).toBe(409);
    finish();
    expect((await pending).status).toBe(202);
    expect((await submit()).status).toBe(202);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("sends only plain text to the fixed server address and uses optional reply_to", async () => {
    const deliver = vi.fn<typeof fetch>(async () =>
      Response.json({ id: "mock-id" }),
    );
    const adapter = resend(config, deliver);
    const handle = createContact();
    expect(
      await (await handle(new Request(url), "test", adapter)).json(),
    ).toEqual({ status: "ready" });
    const result = await handle(post(note), "test", adapter);
    expect(await result.json()).toEqual({ status: "accepted" });
    const [target, init] = deliver.mock.calls[0];
    expect(target).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer dummy",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      from: config.CONTACT_FROM,
      to: [config.CONTACT_TO],
      text: note.message,
      subject: "Lời nhắn từ portfolio",
      reply_to: note.email,
    });
    await handle(post({ message: "<b>Hello</b>" }), "test", adapter);
    expect(
      JSON.parse(String(deliver.mock.calls[1][1]?.body)),
    ).not.toHaveProperty("reply_to");
  });
  it("requires a provider acknowledgement, hides its errors and reuses the same key on retry", async () => {
    const deliver = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("private"))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({ id: "mock-id" }));
    const handle = createContact();
    const send = () => handle(post(note), "test", resend(config, deliver));
    for (const expected of [502, 502, 202]) {
      const result = await send();
      expect(result.status).toBe(expected);
      expect(await result.text()).not.toMatch(
        /dummy|example.org|private|mock-id/,
      );
    }
    const keys = deliver.mock.calls.map(([, options]) =>
      new Headers(options?.headers).get("Idempotency-Key"),
    );
    expect(keys[0]).toMatch(/^portfolio\/[a-f0-9]{64}$/);
    expect(new Set(keys).size).toBe(1);
  });
  it("maps upstream rejection and rate limits without disclosing the recipient", async () => {
    for (const status of [403, 429, 500]) {
      const adapter = resend(config, async () =>
        Response.json({ message: config.CONTACT_TO }, { status }),
      );
      const res = await createContact()(post(note), "test", adapter);
      expect(res.status).toBe(status === 429 ? 429 : 502);
      expect(await res.text()).not.toContain(config.CONTACT_TO);
    }
  });
});

it("exercises the production entry point without leaving the process", async () => {
  const provider = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ id: "test-accepted" }));
  vi.stubGlobal("fetch", provider);
  try {
    const request = post(
      { message: "Test for the Pages entry point" },
      { "CF-Connecting-IP": "192.0.2.18" },
    );
    const response = await onRequest({ request, env: config });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ status: "accepted" });
    expect(provider).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

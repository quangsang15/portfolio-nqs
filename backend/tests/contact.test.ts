import { describe, expect, it, vi } from "vitest";
import { createContact } from "../src/contact.ts";
import { memoryMailbox } from "../src/local.ts";
import { resend, type Mailer } from "../src/mail.ts";
import { onRequest } from "../functions/api/contact.ts";

const origin = "https://portfolio.example";
const url = origin + "/api/contact";
const note = { email: "visitor@example.org", message: "Chào Sáng 👋" };
const config = {
  CONTACT_MODE: "resend",
  CONTACT_FROM: "from@example.org",
  CONTACT_TO: "to@example.org",
  RESEND_API_KEY: "dummy",
};
function post(
  data: unknown,
  mode = "mock",
  headers: Record<string, string> = {},
) {
  return new Request(url, {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      "x-contact-mode": mode,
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
      expect(
        (await onRequest({ request: post(note, "live"), env })).status,
      ).toBe(503);
    }
  });
  it("requires same-origin JSON and the same mode the visitor saw", async () => {
    const { mailer, messages } = memoryMailbox();
    const handle = createContact();
    const run = (req: Request) => handle(req, "test", mailer);
    expect((await run(post(note, "live"))).status).toBe(503);
    expect(
      (await run(post(note, "mock", { origin: "https://elsewhere.example" })))
        .status,
    ).toBe(403);
    expect(
      (await run(post(note, "mock", { "sec-fetch-site": "cross-site" })))
        .status,
    ).toBe(403);
    expect(
      (await run(post(note, "mock", { "content-type": "text/plain" }))).status,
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
      (
        await run(
          post(note, "mock", { "content-length": "20000" }),
          "large",
          mailer,
        )
      ).status,
    ).toBe(413);
    expect(messages).toHaveLength(0);
  });
  it("records mock messages only in memory and never returns their contents", async () => {
    const { mailer, messages } = memoryMailbox();
    const handle = createContact();
    const response = await handle(post(note), "test", mailer);
    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "mocked" });
    expect(messages).toEqual([note]);
    expect(
      await (await handle(new Request(url), "test", mailer)).json(),
    ).toEqual({ status: "mock" });
  });
  it("limits bursts per client, ignores forwarded client headers and recovers", async () => {
    let time = 0;
    const handle = createContact(() => time);
    const { mailer, messages } = memoryMailbox();
    const send = (i: number, ip = "test") =>
      handle(
        post({ message: String(i) }, "mock", { "x-forwarded-for": String(i) }),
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
    ).toEqual({ status: "live" });
    const result = await handle(post(note, "live"), "test", adapter);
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
    await handle(post({ message: "<b>Hello</b>" }, "live"), "test", adapter);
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
    const send = () =>
      handle(post(note, "live"), "test", resend(config, deliver));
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
      const res = await createContact()(post(note, "live"), "test", adapter);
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
      "live",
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
